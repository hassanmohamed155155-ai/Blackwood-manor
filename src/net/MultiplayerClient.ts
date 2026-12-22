import type { ClientMessage, ServerMessage } from '../game/types';

export type ServerMessageHandler = (msg: ServerMessage) => void;

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private onMessage: ServerMessageHandler;
  private onStatusChange: (connected: boolean, error?: string) => void;
  private pending: ClientMessage[] = [];

  constructor(
    onMessage: ServerMessageHandler,
    onStatusChange: (connected: boolean, error?: string) => void
  ) {
    this.onMessage = onMessage;
    this.onStatusChange = onStatusChange;
  }

  connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return new Promise((resolve) => {
        const check = () => {
          if (!this.ws || this.ws.readyState !== WebSocket.CONNECTING) resolve();
          else setTimeout(check, 40);
        };
        check();
      });
    }

    return new Promise((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.onStatusChange(true);
        while (this.pending.length > 0) {
          const msg = this.pending.shift()!;
          ws.send(JSON.stringify(msg));
        }
        resolve();
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as ServerMessage;
          this.onMessage(msg);
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        this.onStatusChange(false, 'Unable to reach multiplayer server.');
        reject(new Error('WebSocket error'));
      };

      ws.onclose = () => {
        this.onStatusChange(false);
        this.ws = null;
      };
    });
  }

  send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type === 'player:update' || msg.type === 'rtc:signal' || msg.type === 'player:noise') {
      // Never queue stale high-frequency state or WebRTC ICE/SDP frames while disconnected
      return;
    } else {
      if (this.pending.length < 16) {
        this.pending.push(msg);
      }
      void this.connect().catch(() => {});
    }
  }

  disconnect(): void {
    this.pending = [];
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
  }
}
