import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
import type { CurrentUser as CurrentUserType } from '@crm/shared';
import { CurrentUser, Roles } from './auth.decorators.js';
import { AuthGuard } from './auth.guard.js';
import { CsrfGuard } from './csrf.guard.js';
import { RolesGuard } from './roles.guard.js';
import { UsersService } from './users.service.js';

@Controller('users')
@Roles('OWNER')
@UseGuards(AuthGuard, CsrfGuard, RolesGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Post()
  create(@Body() body: unknown) {
    return this.users.create(body);
  }

  @Patch(':id')
  update(@CurrentUser() actor: CurrentUserType, @Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    return this.users.update(actor.id, id, body);
  }

  @Put(':id/password')
  setPassword(@CurrentUser() actor: CurrentUserType, @Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    return this.users.setPassword(actor.id, id, body);
  }

  @Delete(':id')
  remove(@CurrentUser() actor: CurrentUserType, @Param('id', ParseIntPipe) id: number) {
    return this.users.remove(actor.id, id);
  }
}
