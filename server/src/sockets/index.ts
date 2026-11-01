import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { Band } from '../models/Band.js';
import { Setlist } from '../models/Setlist.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

let socketServer: Server | undefined;

// Attach Socket.io to the HTTP server and authenticate every socket with an access token.
export function createSocketServer(httpServer: HttpServer) {
  socketServer = new Server(httpServer, { cors: { origin: env.CLIENT_ORIGIN } });
  socketServer.use(async (socket, next) => {
    const token = socket.handshake.auth?.['token'] as string | undefined;
    if (!token) return next(new Error('Authentication required'));
    let userId: string;
    try {
      const payload = jwt.verify(token.replace('Bearer ', ''), env.JWT_ACCESS_SECRET, {
        algorithms: ['HS256'],
      }) as {
        sub: string;
      };
      userId = payload.sub;
    } catch {
      return next(new Error('Invalid access token'));
    }
    // Tokens of a deleted or disabled account must not open a socket.
    if (!(await User.exists({ _id: userId, disabled: { $ne: true } }))) {
      return next(new Error('Invalid access token'));
    }
    socket.data.userId = userId;
    return next();
  });

  socketServer.on('connection', (socket) => {
    // A personal room so all of one user's sockets can be disconnected together.
    socket.join(`user:${socket.data.userId}`);
    // Before every event, check the account still exists and is not disabled.
    socket.use(async (_event, next) => {
      if (await User.exists({ _id: socket.data.userId, disabled: { $ne: true } })) {
        next();
        return;
      }
      socket.disconnect(true);
    });
    socket.on('band:join', async (bandId: string) => {
      if (await userIsBandMember(bandId, socket.data.userId)) socket.join(`band:${bandId}`);
      else socket.emit('socket:error', { message: 'You are not a member of this band.' });
    });
    socket.on('setlist:join', async (setlistId: string) => {
      const setlist = await Setlist.findById(setlistId);
      if (setlist && (await userIsBandMember(setlist.bandId.toString(), socket.data.userId)))
        socket.join(`setlist:${setlistId}`);
      else socket.emit('socket:error', { message: 'You cannot join this setlist.' });
    });
  });
  return socketServer;
}

// Check membership before allowing a musician into a live-update room.
async function userIsBandMember(bandId: string, userId: string) {
  const band = await Band.findById(bandId).select('members');
  return Boolean(band?.members.some((member) => member.userId.toString() === userId));
}

// Disconnect every live-update socket of one user (e.g. after account deletion).
export function disconnectUserSockets(userId: string) {
  socketServer?.in(`user:${userId}`).disconnectSockets(true);
}

// Broadcast a saved setlist change to the band and setlist rooms.
export function emitSetlistChange(
  setlist: { bandId?: unknown; _id?: unknown },
  type: 'created' | 'updated' | 'shared' | 'deleted',
) {
  if (!socketServer) return;
  const payload = { type, setlist };
  const bandId = setlist.bandId?.toString();
  const setlistId = setlist._id?.toString();
  if (bandId) socketServer.to(`band:${bandId}`).emit('setlist:changed', payload);
  if (setlistId) socketServer.to(`setlist:${setlistId}`).emit('setlist:changed', payload);
}
