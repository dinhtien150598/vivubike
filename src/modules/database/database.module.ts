import { Injectable, Module, OnApplicationBootstrap } from '@nestjs/common';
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
      useFactory: (config: ConfigService) => {
        // App-side pg pool size (Task 3.3). Through PgBouncer in
        // transaction mode the app-side pool can be modest — PgBouncer
        // multiplexes many client connections onto a few server ones.
        // Direct-connect deployments (local dev, or prod without
        // PgBouncer) should raise DB_POOL_SIZE instead.
        const poolSize = Number(process.env.DB_POOL_SIZE) || 40;
        return {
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
            // `connectionLimit` is kept for config parity, but pg.Pool
            // only reads `max` — TypeORM's postgres driver merges
            // `extra` last, so `max` here is what actually sizes the
            // pool (DB_POOL_SIZE is a no-op without it).
            connectionLimit: poolSize,
            max: poolSize,
          },
        };
      },
    }),
  ],
  providers: [LegacyRepositoryBridge],
  exports: [LegacyRepositoryBridge],
})
export class DatabaseModule {}
