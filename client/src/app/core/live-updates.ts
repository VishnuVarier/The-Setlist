import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { Subject } from 'rxjs';
import { AuthService } from './auth';
import { Setlist } from './api';

export interface SetlistChange {
  type: 'created' | 'updated' | 'shared' | 'deleted';
  setlist: Setlist;
}

@Injectable({ providedIn: 'root' })
export class LiveUpdatesService {
  private socket?: Socket;
  readonly setlistChanges = new Subject<SetlistChange>();

  constructor(private readonly auth: AuthService) {}

  // Connect to Socket.io using the current access token.
  connect() {
    if (this.socket?.connected || !this.auth.token()) return;
    this.socket = io({
      auth: { token: this.auth.token() },
      autoConnect: false,
      transports: ['websocket'],
    });
    this.socket.on('setlist:changed', (change: SetlistChange) => this.setlistChanges.next(change));
    this.socket.connect();
  }

  // Join a band room so all setlist changes for that band are received.
  joinBand(bandId: string) {
    this.connect();
    this.socket?.emit('band:join', bandId);
  }

  // Close the connection when the user leaves the live-update screen.
  disconnect() {
    this.socket?.disconnect();
    this.socket = undefined;
  }
}
