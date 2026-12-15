import { BadRequestException, type ValidationPipe } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, Matches, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { codedErrorsToException, createValidationPipe } from './validation-errors.js';

const LOGIN_TEXT = 'Login: 3–32 characters, Latin letters, digits, . _ -';
const PASSWORD_TEXT = 'Password must be at least 8 characters';
const FILES_TEXT = 'Up to 10 images or one PDF, 10 MB in total';

class UserDto {
  @Matches(/^[a-z0-9._-]{3,32}$/, { message: LOGIN_TEXT, context: { code: 'LOGIN_INVALID' } })
  login!: string;

  @MinLength(8, { message: PASSWORD_TEXT, context: { code: 'PASSWORD_TOO_SHORT' } })
  password!: string;
}

class FilesDto {
  // Two decorators, one code and one text: the item must be reported once.
  @IsString({ message: FILES_TEXT, context: { code: 'FILES_INVALID' } })
  @MaxLength(3, { message: FILES_TEXT, context: { code: 'FILES_INVALID' } })
  files!: string;
}

class BuiltInDto {
  @IsNotEmpty()
  sku!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  price!: number;
}

class MixedDto {
  @Matches(/^[a-z0-9._-]{3,32}$/, { message: LOGIN_TEXT, context: { code: 'LOGIN_INVALID' } })
  login!: string;

  @IsNotEmpty()
  sku!: string;
}

class LineDto {
  @Min(1)
  quantity!: number;

  @IsString({ message: FILES_TEXT, context: { code: 'FILES_INVALID' } })
  name!: string;
}

class NestedDto {
  @ValidateNested({ each: true })
  @Type(() => LineDto)
  items!: LineDto[];
}

class PlainDto {
  @IsString()
  name!: string;

  @Type(() => Number)
  @IsInt()
  qty!: number;
}

const rejection = async (pipe: ValidationPipe, dto: new () => object, body: object) => {
  try {
    await pipe.transform(body, { type: 'body', metatype: dto });
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (error as BadRequestException).getResponse() as Record<string, unknown>;
  }
  throw new Error('the pipe accepted the body');
};

describe('createValidationPipe', () => {
  const pipe = createValidationPipe();

  it('keeps whitelist and transform as main.ts had them', async () => {
    const result = (await pipe.transform(
      { name: 'Soap', qty: '3', extra: 'dropped' },
      { type: 'body', metatype: PlainDto },
    )) as PlainDto;

    expect(result).toBeInstanceOf(PlainDto);
    expect(result.qty).toBe(3);
    expect(result).not.toHaveProperty('extra');
  });

  it('AC-15: one coded failure gives 400, errors[] with the code and a top-level code', async () => {
    const body = await rejection(pipe, UserDto, { login: 'a', password: 'long-enough-password' });

    expect(body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: [LOGIN_TEXT],
      errors: [{ code: 'LOGIN_INVALID', message: LOGIN_TEXT }],
      code: 'LOGIN_INVALID',
    });
  });

  it('AC-15: two coded failures give one item each in order and no top-level code', async () => {
    const body = await rejection(pipe, UserDto, { login: 'a', password: '123' });

    expect(body.message).toEqual([LOGIN_TEXT, PASSWORD_TEXT]);
    expect(body.errors).toEqual([
      { code: 'LOGIN_INVALID', message: LOGIN_TEXT },
      { code: 'PASSWORD_TOO_SHORT', message: PASSWORD_TEXT },
    ]);
    expect(body).not.toHaveProperty('code');
    expect(body).not.toHaveProperty('params');
  });

  it('AC-15: identical items from several decorators are reported once', async () => {
    const body = await rejection(pipe, FilesDto, { files: 12345 });

    expect(body.errors).toEqual([{ code: 'FILES_INVALID', message: FILES_TEXT }]);
    expect(body.message).toEqual([FILES_TEXT]);
    expect(body.code).toBe('FILES_INVALID');
  });

  it('AC-16: built-in messages come as items without a code and without a top-level code', async () => {
    const body = await rejection(pipe, BuiltInDto, { sku: '', price: -5 });

    expect(body.message).toEqual(['sku should not be empty', 'price must not be less than 0']);
    const errors = body.errors as { code?: string; message: string }[];
    expect(errors.map((item) => item.message)).toEqual(body.message);
    for (const item of errors) {
      expect(item.code).toBeUndefined();
    }
    expect(body).not.toHaveProperty('code');
  });

  it('AC-15: a coded item next to an uncoded one keeps both in order, with no top-level code', async () => {
    const body = await rejection(pipe, MixedDto, { login: 'a', sku: '' });

    expect(body.errors).toEqual([
      { code: 'LOGIN_INVALID', message: LOGIN_TEXT },
      { message: 'sku should not be empty' },
    ]);
    expect(body.message).toEqual([LOGIN_TEXT, 'sku should not be empty']);
    expect(body).not.toHaveProperty('code');
  });

  it('a single uncoded item does not get a top-level code', async () => {
    const body = await rejection(pipe, BuiltInDto, { sku: 'x', price: -1 });

    expect(body.errors).toEqual([{ message: 'price must not be less than 0' }]);
    expect(body).not.toHaveProperty('code');
  });

  it('AC-16: built-in messages of nested fields keep the path, as Nest writes them', async () => {
    const body = await rejection(pipe, NestedDto, {
      items: [
        { quantity: 0, name: 'a' },
        { quantity: 0, name: 'b' },
      ],
    });

    expect(body.message).toEqual([
      'items.0.quantity must not be less than 1',
      'items.1.quantity must not be less than 1',
    ]);
  });

  it('coded messages of nested fields have no path, so equal ones collapse', async () => {
    const body = await rejection(pipe, NestedDto, {
      items: [
        { quantity: 1, name: 1 },
        { quantity: 1, name: 2 },
      ],
    });

    expect(body.errors).toEqual([{ code: 'FILES_INVALID', message: FILES_TEXT }]);
  });

  it('accepts a valid body', async () => {
    const result = await pipe.transform(
      { login: 'owner', password: 'long-enough-password' },
      {
        type: 'body',
        metatype: UserDto,
      },
    );

    expect(result).toMatchObject({ login: 'owner' });
  });
});

describe('codedErrorsToException', () => {
  const bodyOf = (items: Parameters<typeof codedErrorsToException>[0]) =>
    codedErrorsToException(items).getResponse() as Record<string, unknown>;

  it('AC-15: returns a BadRequestException', () => {
    const exception = codedErrorsToException([{ code: 'LOGIN_INVALID' }]);

    expect(exception).toBeInstanceOf(BadRequestException);
    expect(exception.getStatus()).toBe(400);
  });

  it('AC-15: one item gets the top-level code, with catalog message in message and errors', () => {
    expect(bodyOf([{ code: 'LOGIN_INVALID' }])).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      code: 'LOGIN_INVALID',
      message: [LOGIN_TEXT],
      errors: [{ code: 'LOGIN_INVALID', message: LOGIN_TEXT }],
    });
  });

  it('one item with params also puts the params at the top level and on the item', () => {
    const body = bodyOf([{ code: 'RETURN_QUANTITY_TOO_HIGH', params: { name: 'Cream', available: 2 } }]);
    const text = 'You can return at most 2 pcs of "Cream"';

    expect(body.code).toBe('RETURN_QUANTITY_TOO_HIGH');
    expect(body.params).toEqual({ name: 'Cream', available: 2 });
    expect(body.message).toEqual([text]);
    expect(body.errors).toEqual([
      { code: 'RETURN_QUANTITY_TOO_HIGH', params: { name: 'Cream', available: 2 }, message: text },
    ]);
  });

  it('AC-15: two items keep their order and get no top-level code or params', () => {
    const body = bodyOf([{ code: 'LOGIN_INVALID' }, { code: 'PASSWORD_TOO_SHORT' }]);

    expect(body.code).toBeUndefined();
    expect(body.params).toBeUndefined();
    expect(body.message).toEqual([LOGIN_TEXT, PASSWORD_TEXT]);
    expect(body.errors).toEqual([
      { code: 'LOGIN_INVALID', message: LOGIN_TEXT },
      { code: 'PASSWORD_TOO_SHORT', message: PASSWORD_TEXT },
    ]);
  });

  it('reports identical items once, so a duplicate leaves one item with the top-level code', () => {
    const body = bodyOf([{ code: 'LOGIN_INVALID' }, { code: 'LOGIN_INVALID' }]);

    expect(body.errors).toEqual([{ code: 'LOGIN_INVALID', message: LOGIN_TEXT }]);
    expect(body.message).toEqual([LOGIN_TEXT]);
    expect(body.code).toBe('LOGIN_INVALID');
  });

  it('keeps items with the same code but different params', () => {
    const body = bodyOf([
      { code: 'RETURN_ALREADY_FULL', params: { name: 'A' } },
      { code: 'RETURN_ALREADY_FULL', params: { name: 'B' } },
    ]);

    expect(body.errors).toHaveLength(2);
    expect(body.code).toBeUndefined();
  });
});
