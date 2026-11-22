import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // BoQ uploads arrive base64-encoded in JSON (i-BoQ, max 15 MB file).
  app.useBodyParser("json", { limit: "25mb" });

  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true }),
  );
  app.enableCors();

  const config = new DocumentBuilder()
    .setTitle("RASID API")
    .setDescription("RASID (راصد) REST API — RASID_BUILD_SPEC.md §6")
    .setVersion("0.0.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/docs", app, document);

  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port, "0.0.0.0");

  console.log(`RASID API listening on http://localhost:${port}/api/v1`);
}

void bootstrap();
