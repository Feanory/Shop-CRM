import { Body, Controller, Get, Put } from '@nestjs/common';
import { UpdateChannelSurchargeDto } from './channel-surcharge.dto.js';
import { ChannelSurchargeService } from './channel-surcharge.service.js';

/** Open to sellers too, by the owner's decision (docs/features/sales-channels/spec.md). */
@Controller('channel-surcharge')
export class ChannelSurchargeController {
  constructor(private readonly surcharge: ChannelSurchargeService) {}

  @Get()
  get() {
    return this.surcharge.get();
  }

  @Put()
  set(@Body() dto: UpdateChannelSurchargeDto) {
    return this.surcharge.set(dto.percent);
  }
}
