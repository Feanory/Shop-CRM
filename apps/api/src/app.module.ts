import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProductsModule } from './products/products.module.js';
import { SalesModule } from './sales/sales.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { SuppliersModule } from './suppliers/suppliers.module.js';
import { ReceiptsModule } from './receipts/receipts.module.js';
import { StocktakesModule } from './stocktakes/stocktakes.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ReportQuestionsModule } from './report-questions/report-questions.module.js';
import { ErrorTrackingModule } from './error-tracking/error-tracking.module.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../../.env', '.env'] }),
    ErrorTrackingModule,
    PrismaModule,
    ProductsModule,
    SalesModule,
    ReportsModule,
    SuppliersModule,
    ReceiptsModule,
    StocktakesModule,
    AuthModule,
    ReportQuestionsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
