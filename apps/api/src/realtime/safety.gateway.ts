import { Logger } from "@nestjs/common";
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";

/**
 * Realtime channel (spec §2). Dashboards join a project room and receive live
 * safety events (SOS, permit violations). Falls back to polling client-side.
 */
@WebSocketGateway({ cors: { origin: "*" } })
export class SafetyGateway {
  private readonly logger = new Logger(SafetyGateway.name);

  @WebSocketServer()
  server!: Server;

  @SubscribeMessage("join")
  join(
    @MessageBody() body: { projectId: string },
    @ConnectedSocket() client: Socket,
  ): { joined: string } {
    const room = `project:${body.projectId}`;
    void client.join(room);
    return { joined: room };
  }

  /** Emit an event to everyone watching a project. */
  broadcastToProject(projectId: string, event: string, data: unknown): void {
    if (!this.server) return;
    this.server.to(`project:${projectId}`).emit(event, data);
    this.logger.debug(`broadcast ${event} → project:${projectId}`);
  }
}
