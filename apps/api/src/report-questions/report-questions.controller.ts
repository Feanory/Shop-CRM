import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import type { AskQuestionResponse } from '@crm/shared';
import { NoMcp, Roles } from '../auth/auth.decorators.js';
import { AskQuestionDto } from './report-questions.dto.js';
import { ReportQuestionsService } from './report-questions.service.js';

/** Owner-only; an MCP client is an AI itself and must not spend the Gemini quota. */
@NoMcp()
@Controller('report-questions')
export class ReportQuestionsController {
  constructor(private readonly service: ReportQuestionsService) {}

  @Roles('OWNER')
  @Post()
  @HttpCode(200)
  ask(@Body() body: AskQuestionDto): Promise<AskQuestionResponse> {
    return this.service.ask(body);
  }
}
