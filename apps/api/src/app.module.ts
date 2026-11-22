import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { PrismaModule } from "./prisma/prisma.module";
import { HealthModule } from "./health/health.module";
import { AuthModule } from "./auth/auth.module";
import { OrgsModule } from "./orgs/orgs.module";
import { UsersModule } from "./users/users.module";
import { ProjectsModule } from "./projects/projects.module";
import { ZonesModule } from "./zones/zones.module";
import { CrewModule } from "./crew/crew.module";
import { TasksModule } from "./tasks/tasks.module";
import { StorageModule } from "./storage/storage.module";
import { FilesModule } from "./files/files.module";
import { WeatherModule } from "./weather/weather.module";
import { DailyLogsModule } from "./daily-logs/daily-logs.module";
import { SyncModule } from "./sync/sync.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { AttendanceModule } from "./attendance/attendance.module";
import { ObservationsModule } from "./observations/observations.module";
import { IncidentsModule } from "./incidents/incidents.module";
import { PermitsModule } from "./permits/permits.module";
import { SosModule } from "./sos/sos.module";
import { InsightsModule } from "./insights/insights.module";
import { ProgressModule } from "./progress/progress.module";
import { DocumentsModule } from "./documents/documents.module";
import { RfisModule } from "./rfis/rfis.module";
import { ReportsModule } from "./reports/reports.module";
import { QualityModule } from "./quality/quality.module";
import { VoiceNotesModule } from "./voice-notes/voice-notes.module";
import { IngestModule } from "./ingest/ingest.module";
import { BoqModule } from "./boq/boq.module";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { RolesGuard } from "./common/guards/roles.guard";
import { RequestContextInterceptor } from "./common/interceptors/request-context.interceptor";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Storage for the auth rate-limit guard (applied on AuthController only).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    PrismaModule,
    AuthModule,
    HealthModule,
    OrgsModule,
    UsersModule,
    ProjectsModule,
    ZonesModule,
    CrewModule,
    TasksModule,
    StorageModule,
    FilesModule,
    WeatherModule,
    DailyLogsModule,
    NotificationsModule,
    AttendanceModule,
    ObservationsModule,
    IncidentsModule,
    PermitsModule,
    SosModule,
    InsightsModule,
    ProgressModule,
    DocumentsModule,
    RfisModule,
    ReportsModule,
    QualityModule,
    VoiceNotesModule,
    IngestModule,
    BoqModule,
    SyncModule,
  ],
  providers: [
    // Order matters: authenticate (JwtAuthGuard) before authorizing (RolesGuard).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: RequestContextInterceptor },
  ],
})
export class AppModule {}
