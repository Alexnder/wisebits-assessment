import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async findAll(
    @Req() req: AuthenticatedRequest,
    @Query('search') search?: string,
  ) {
    const userId = req.user.userId;
    if (search) {
      return this.usersService.search(search, userId);
    }
    return this.usersService.findAll(userId);
  }
}
