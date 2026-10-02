import {
  Inject,
  Injectable,
  Module,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { setLegacyDataSource } from '@common/utils/legacy-repository';

@Injectable()
export class LegacyRepositoryBridge implements OnApplicationBootstrap {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // onApplicationBootstrap (not onModuleInit): the DataSource connects
  // after module init, and the bridge must hand out a ready DataSource.
  onApplicationBootstrap() {
    setLegacyDataSource(this.dataSource);
  }
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        // name: 'default',
        type: 'postgres',
        host: config.get<string>('database.host'),
        port: +config.get<string>('database.port'),
        username: config.get<string>('database.user'),
        password: config.get<string>('database.password'),
        database: config.get<string>('database.db'),
        migrations: [__dirname + '/../../migrations/*.{js,ts}'],
        synchronize: config.get<boolean>('database.synchronize') ?? false,
        autoLoadEntities: true,
        extra: {
          connectionLimit: 200,
        },
      }),
    }),
  ],
  providers: [LegacyRepositoryBridge],
  exports: [LegacyRepositoryBridge],
})
export class DatabaseModule {}
