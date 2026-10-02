import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { SIMApis } from '@common/constants/api.constant';
import {
  Get,
  Body,
  Controller,
  Post,
  Query,
  Param,
  Put,
  Delete,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { I18n, I18nContext } from 'nestjs-i18n';
import { SIMService } from './sim.service';
import { CreateSimDto } from './dto/create-sim.dto';
import { ListSIMDto } from './dto/list-sim.dto';
import { UpdateSimDto } from './dto/update-sim.dto';

@ApiTags('admin/sims')
@Controller('admin/sims')
export class SIMController {
  constructor(private readonly simService: SIMService) {}

  @AdminAuth(SIMApis.ADD_SIM)
  @ApiOperation({
    summary: 'Create a SIM, role have permission ADD_SIM',
  })
  @Post()
  create(@Body() payload: CreateSimDto, @I18n() i18n: I18nContext) {
    return this.simService.create(payload, i18n.lang);
  }

  @AdminAuth(SIMApis.VIEW_SIM)
  @ApiOperation({
    summary: 'Find all SIM, role have permission VIEW_SIM',
  })
  @Get()
  findAll(@Query() payload: ListSIMDto) {
    return this.simService.findAll(payload);
  }

  @AdminAuth(SIMApis.VIEW_SIM)
  @ApiOperation({
    summary: 'Find one SIM, role have permission VIEW_SIM',
  })
  @Get('/:id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext) {
    return this.simService.findOne(+id, i18n.lang);
  }

  @AdminAuth(SIMApis.EDIT_SIM)
  @ApiOperation({
    summary: 'Update a SIM, role have permission EDIT_SIM',
  })
  @Put('/:id')
  update(
    @Param('id') id: string,
    @Body() payload: UpdateSimDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.simService.update(+id, payload, i18n.lang);
  }

  @AdminAuth(SIMApis.DELETE_SIM)
  @ApiOperation({
    summary: 'Delete SIM, role have permission DELETE_SIM',
  })
  @Delete('/:id')
  delete(@Param('id') id: string, @I18n() i18n: I18nContext) {
    return this.simService.deleteOne(+id, i18n.lang);
  }
}
