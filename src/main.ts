import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    // Cho phép Next.js gọi API từ port 3000
    app.enableCors({
        origin: 'http://localhost:3000',
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    });

    const port = process.env.PORT || 3001;

    await app.listen(port);

    console.log(`Backend is running at http://localhost:${port}`);
}

bootstrap();
