import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { API_ERRORS } from '../common/api-errors.js';

const QUESTION_OPTIONS = { message: API_ERRORS.QUESTION_LENGTH.message({}), context: { code: 'QUESTION_LENGTH' } };
const LANGUAGE_OPTIONS = { message: API_ERRORS.LANGUAGE_INVALID.message({}), context: { code: 'LANGUAGE_INVALID' } };

export class QuestionTurnDto {
  @IsString() @MaxLength(500) question!: string;
  @IsString() @MaxLength(4000) answer!: string;
}

export class AskQuestionDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString(QUESTION_OPTIONS)
  @Length(1, 500, QUESTION_OPTIONS)
  question!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => QuestionTurnDto)
  history?: QuestionTurnDto[];

  @IsOptional() @IsBoolean() explainOrderList?: boolean;

  @IsOptional() @IsIn(['en', 'uk'], LANGUAGE_OPTIONS) language?: 'en' | 'uk';
}
