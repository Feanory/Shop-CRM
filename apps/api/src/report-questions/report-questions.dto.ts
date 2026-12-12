import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  ValidateNested,
} from 'class-validator';

const QUESTION_MESSAGE = 'Питання має містити від 1 до 500 символів';

export class QuestionTurnDto {
  @IsString() @MaxLength(500) question!: string;
  @IsString() @MaxLength(4000) answer!: string;
}

export class AskQuestionDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: QUESTION_MESSAGE })
  @Length(1, 500, { message: QUESTION_MESSAGE })
  question!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => QuestionTurnDto)
  history?: QuestionTurnDto[];

  @IsOptional() @IsBoolean() explainOrderList?: boolean;
}
