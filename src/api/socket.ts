import { io, Socket } from 'socket.io-client'

let socket: Socket | null = null

export const getSocket = (): Socket => {
  if (!socket) {
    socket = io('http://localhost:3002', {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000
    })

    socket.on('connect', () => {
      console.log('✅ WebSocket连接成功')
    })

    socket.on('disconnect', () => {
      console.log('⚠️ WebSocket连接断开')
    })

    socket.on('connect_error', (err: Error) => {
      console.error('❌ WebSocket连接错误:', err.message)
    })
  }
  return socket
}

export const joinRoom = (room: string) => {
  getSocket().emit('join-room', room)
}

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}
