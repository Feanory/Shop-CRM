import { IsNumber, Max, Min } from 'class-validator';

export class UpdateChannelSurchargeDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) percent: number;
}
