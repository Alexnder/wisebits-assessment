import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterUserDto) {
    const user = await this.usersService.create(dto);
    const payload = { sub: user._id.toString(), username: user.username };
    return {
      access_token: this.jwtService.sign(payload),
      user: { id: user._id, username: user.username, email: user.email },
    };
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const payload = { sub: user._id.toString(), username: user.username };
    return {
      access_token: this.jwtService.sign(payload),
      user: { id: user._id, username: user.username, email: user.email },
    };
  }
}
