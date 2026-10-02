/**
 * DI token for the shared RabbitMQ ClientProxy. The app talks to ONE
 * queue (its own microservice — see main.ts connectMicroservice), so
 * every publisher injects the same client.
 */
export const RABBITMQ_CLIENT = 'RABBITMQ_CLIENT';
