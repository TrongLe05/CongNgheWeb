"use client"

import * as signalR from "@microsoft/signalr"

const ACCESS_TOKEN_KEY = "ctxh_access_token"

function resolveHubUrl(): string {
  const explicitHubUrl = process.env.NEXT_PUBLIC_SIGNALR_URL?.trim()
  if (explicitHubUrl) {
    return explicitHubUrl.replace(/\/+$/, "")
  }
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
  ).replace(/\/+$/, "")
  const baseOrigin = apiUrl.replace(/\/api\/v1$/i, "")
  return `${baseOrigin}/hubs/ctxh`
}

const signalRLogger: signalR.ILogger = {
  log(logLevel: signalR.LogLevel, message: string) {
    // Route SignalR transport/negotiation failures to console.warn instead of
    // console.error so transient backend downtime does not trigger Next.js's
    // dev error overlay while connect() handles failures gracefully.
    if (logLevel >= signalR.LogLevel.Warning) {
      console.warn(`[SignalR] ${message}`)
    }
  },
}

class CtxhSignalRClient {
  private connection: signalR.HubConnection | null = null
  private startPromise: Promise<signalR.HubConnection | null> | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private readonly joinedActivities = new Set<string>()

  private async rejoinTrackedGroups(conn: signalR.HubConnection): Promise<void> {
    if (conn.state !== signalR.HubConnectionState.Connected) return
    for (const activityId of this.joinedActivities) {
      try {
        await conn.invoke("JoinActivityGroup", activityId)
      } catch {
        // Ignore transient rejoin error; next reconnect or user action will retry
      }
    }
  }

  private scheduleRetry(): void {
    if (typeof window === "undefined" || this.retryTimer) return
    if (!window.localStorage.getItem(ACCESS_TOKEN_KEY)) return
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      void this.connect()
    }, 3000)
  }

  private ensureConnection(): signalR.HubConnection {
    if (this.connection) {
      return this.connection
    }

    const conn = new signalR.HubConnectionBuilder()
      .withUrl(resolveHubUrl(), {
        accessTokenFactory: () => {
          if (typeof window === "undefined") return ""
          return window.localStorage.getItem(ACCESS_TOKEN_KEY) ?? ""
        },
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(signalRLogger)
      .build()

    conn.onreconnected(async () => {
      await this.rejoinTrackedGroups(conn)
    })

    conn.onclose(() => {
      this.scheduleRetry()
    })

    this.connection = conn
    return conn
  }

  public async connect(): Promise<signalR.HubConnection | null> {
    if (typeof window === "undefined") return null
    const token = window.localStorage.getItem(ACCESS_TOKEN_KEY)
    if (!token) return null

    if (this.retryTimer) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }

    const conn = this.ensureConnection()
    if (conn.state === signalR.HubConnectionState.Connected) {
      return conn
    }

    if (this.startPromise) {
      return this.startPromise
    }

    this.startPromise = (async () => {
      try {
        if (conn.state === signalR.HubConnectionState.Disconnected) {
          await conn.start()
          await this.rejoinTrackedGroups(conn)
        }
        return conn
      } catch {
        this.scheduleRetry()
        return null
      } finally {
        this.startPromise = null
      }
    })()

    return this.startPromise
  }

  public async disconnect(): Promise<void> {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
    this.joinedActivities.clear()
    if (this.connection && this.connection.state !== signalR.HubConnectionState.Disconnected) {
      try {
        await this.connection.stop()
      } catch {
        // Ignore stop errors
      }
    }
  }

  public async joinActivityGroup(activityId: string): Promise<void> {
    if (!activityId) return
    this.joinedActivities.add(activityId)
    const conn = await this.connect()
    if (conn && conn.state === signalR.HubConnectionState.Connected) {
      try {
        await conn.invoke("JoinActivityGroup", activityId)
      } catch {
        // Group stays tracked in joinedActivities for automatic rejoin on reconnect
      }
    }
  }

  public async leaveActivityGroup(activityId: string): Promise<void> {
    if (!activityId) return
    this.joinedActivities.delete(activityId)
    if (this.connection && this.connection.state === signalR.HubConnectionState.Connected) {
      try {
        await this.connection.invoke("LeaveActivityGroup", activityId)
      } catch {
        // Ignore leave errors when closing
      }
    }
  }

  public on<T>(eventName: string, handler: (payload: T) => void): () => void {
    const conn = this.ensureConnection()
    conn.on(eventName, handler)
    void this.connect()
    return () => {
      conn.off(eventName, handler)
    }
  }
}

export const signalRClient = new CtxhSignalRClient()
