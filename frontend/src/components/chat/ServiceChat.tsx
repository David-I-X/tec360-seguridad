"use client"

import { useEffect, useId, useState, useRef } from "react"
import { Send, MessageSquare } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { fetchWithAuth } from "@/lib/api"
import { serviceWebSocket, WebSocketMessage } from "@/lib/websocket"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { StatusLed } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"

interface Message {
    id: string
    service_id: string
    sender_id: string
    text: string
    created_at: string
    is_read: boolean
}

interface ServiceChatProps {
    serviceId: string
}

export function ServiceChat({ serviceId }: ServiceChatProps) {
    const { user } = useAuth()
    const inputId = useId()
    const [token, setToken] = useState<string | null>(null)
    const [messages, setMessages] = useState<Message[]>([])
    const [inputText, setInputText] = useState("")
    const [isLoading, setIsLoading] = useState(true)
    const scrollRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        setToken(localStorage.getItem("access_token"))
    }, [])

    // Scroll to bottom whenever messages change
    useEffect(() => {
        if (scrollRef.current) {
            const scrollContainer = scrollRef.current.querySelector('[data-radix-scroll-area-viewport]')
            if (scrollContainer) {
                scrollContainer.scrollTop = scrollContainer.scrollHeight
            }
        }
    }, [messages])

    // Load initial messages and mark as read
    useEffect(() => {
        if (!user || !token || !serviceId) return

        const loadMessages = async () => {
            try {
                const data = await fetchWithAuth(`/api/services/${serviceId}/messages?limit=100`)
                if (Array.isArray(data)) {
                    setMessages(data)
                }
                
                // Mark as read
                await fetchWithAuth(`/api/services/${serviceId}/messages/read`, {
                    method: 'POST'
                })
            } catch (error) {
                console.error("Failed to load chat history", error)
            } finally {
                setIsLoading(false)
            }
        }

        loadMessages()
    }, [user, token, serviceId])

    // WebSocket connection
    useEffect(() => {
        if (!user || !token || !serviceId) return

        // Ensure we are connected
        if (!serviceWebSocket.isConnected) {
            serviceWebSocket.connect(serviceId, token)
        }

        const handleMessage = (msg: WebSocketMessage) => {
            if (msg.type === "chat_message") {
                setMessages(prev => {
                    // Check if we already have it to avoid duplicates
                    if (prev.some(m => m.id === msg.data.id)) return prev
                    return [...prev, msg.data]
                })
                
                // If the message is from the other person, mark as read
                if (msg.data.sender_id !== user.id) {
                    fetchWithAuth(`/api/services/${serviceId}/messages/read`, {
                        method: 'POST'
                    }).catch(console.error)
                }
            }
        }

        const unsubscribe = serviceWebSocket.onMessage(handleMessage)

        return () => {
            unsubscribe()
        }
    }, [user, token, serviceId])

    const handleSend = () => {
        if (!inputText.trim()) return

        serviceWebSocket.sendChatMessage(inputText.trim())
        setInputText("")
    }

    if (isLoading) {
        return (
            <div
                role="status"
                aria-label="Cargando mensajes"
                className="flex items-center justify-center h-full min-h-[300px] bg-[#D8DEE9] dark:bg-[#16181D] border border-[#64748B]"
            >
                <div
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none rounded-none h-8 w-8 border-2 border-[#64748B] border-b-[#0B0B0D] dark:border-b-[#E2E8F0]"
                />
                <span className="sr-only">Cargando mensajes</span>
            </div>
        )
    }

    return (
        <div className="flex flex-col h-full bg-[#D8DEE9] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] rounded-none overflow-hidden border border-[#64748B]">
            <ScrollArea className="flex-1 min-h-0" ref={scrollRef}>
                <div className="space-y-4 p-4">
                    {messages.length === 0 ? (
                        <div className="text-center text-[#334155] dark:text-[#CBD5E1] my-8 flex flex-col items-center font-mono text-xs">
                            <MessageSquare className="h-9 w-9 mb-2 opacity-60" aria-hidden="true" />
                            <p className="font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0]">No hay mensajes aún.</p>
                            <p className="text-xs mt-1">Envía el primer mensaje para coordinar tu servicio.</p>
                        </div>
                    ) : (
                        messages.map((msg) => {
                            const isMe = msg.sender_id === user?.id
                            
                            return (
                                <div
                                    key={msg.id}
                                    className={`flex flex-col max-w-[80%] ${isMe ? 'ml-auto' : 'mr-auto'}`}
                                >
                                    <div
                                        className={`px-4 py-2.5 rounded-none ${
                                            isMe 
                                                ? 'flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#232429] text-[#0B0B0D] dark:text-[#E2E8F0]' 
                                                : 'flat-readout-light dark:flat-readout-dark bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]'
                                        }`}
                                    >
                                        <p className="text-sm break-words whitespace-pre-wrap">{msg.text}</p>
                                    </div>
                                    <span className={`font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] mt-1 ${isMe ? 'text-right' : 'text-left'}`}>
                                        {format(new Date(msg.created_at), "h:mm a", { locale: es })}
                                    </span>
                                </div>
                            )
                        })
                    )}
                </div>
            </ScrollArea>
            
            <div className="p-3 bg-[#D8DEE9] dark:bg-[#16181D] border-t border-[#64748B]">
                <form
                    onSubmit={(e) => {
                        e.preventDefault()
                        handleSend()
                    }}
                    className="flex gap-2"
                >
                    <label htmlFor={inputId} className="sr-only">
                        Escribe un mensaje
                    </label>
                    <input
                        id={inputId}
                        type="text"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        placeholder="Escribe un mensaje..."
                        className="flex-1 h-10 px-3 rounded-[6px] neu-inset-light dark:neu-inset-dark text-sm text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] focus-visible:outline-offset-[-3px]"
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
                                e.preventDefault()
                            }
                        }}
                    />
                    <button
                        type="submit"
                        disabled={!inputText.trim()}
                        aria-label="Enviar mensaje"
                        className="neu-raised-light dark:neu-raised-dark rounded-[6px] h-10 px-3 shrink-0 inline-flex items-center justify-center gap-2 text-[#0B0B0D] dark:text-[#E2E8F0] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] focus-visible:outline-offset-[-3px] disabled:opacity-50 disabled:pointer-events-none"
                    >
                        <StatusLed tone="violet" polarity="light" className="h-4 w-1 dark:border-[#E2E8F0]" />
                        <Send className="h-4 w-4" aria-hidden="true" />
                    </button>
                </form>
            </div>
        </div>
    )
}
