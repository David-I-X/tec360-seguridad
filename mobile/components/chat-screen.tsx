/**
 * ChatScreen — Pantalla de chat reutilizable ORVA v4.5 para cliente y técnico.
 * Se conecta al WebSocket de servicio y muestra historial persistido.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MONO_FONT, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { fetchWithAuth, getAuthToken } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useAppTheme } from '@/lib/theme-context';
import { serviceWebSocket } from '@/lib/websocket';

interface Message {
  id: string;
  service_id: string;
  sender_id: string;
  sender_name?: string;
  text: string;
  created_at: string;
  is_read: boolean;
}

interface ChatScreenProps {
  serviceId: string;
  onBack: () => void;
  otherParticipantName?: string;
}

export default function ChatScreen({ serviceId, onBack, otherParticipantName }: ChatScreenProps) {
  const { user } = useAuth();
  const { palette, isDark } = useAppTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList<Message>>(null);
  const currentUserId = user?.id;

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetchWithAuth(`/services/${serviceId}/messages?limit=100`);
      if (res.ok) {
        const data = (await res.json()) as Message[];
        setMessages(Array.isArray(data) ? data : []);
      }
    } catch (e: unknown) {
      console.error('[Chat] Error loading history:', e);
    } finally {
      setLoading(false);
    }
  }, [serviceId]);

  useEffect(() => {
    loadHistory();

    const connectWS = async () => {
      const token = await getAuthToken();
      if (token) {
        serviceWebSocket.connect(serviceId, token);
      }
    };
    connectWS();

    const unsubscribe = serviceWebSocket.onMessage((msg) => {
      if (msg.type === 'chat_message' && msg.data) {
        const newMessage: Message = {
          id: msg.data.id,
          service_id: msg.data.service_id,
          sender_id: msg.data.sender_id,
          sender_name: msg.data.sender_name,
          text: msg.data.text,
          created_at: msg.data.created_at,
          is_read: false,
        };
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMessage.id)) return prev;
          return [...prev, newMessage];
        });
      }
    });

    fetchWithAuth(`/services/${serviceId}/messages/read`, { method: 'POST' }).catch(() => {});

    return () => {
      unsubscribe();
    };
  }, [serviceId, loadHistory]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  const handleSend = useCallback(() => {
    const text = inputText.trim();
    if (!text || sending) return;

    setSending(true);
    serviceWebSocket.sendChatMessage(text);
    setInputText('');
    Keyboard.dismiss();
    setSending(false);
  }, [inputText, sending]);

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isMe = item.sender_id === currentUserId;
    return (
      <View style={[styles.bubbleRow, isMe ? styles.bubbleRowRight : styles.bubbleRowLeft]}>
        {!isMe && (
          <View
            style={[
              styles.avatarTile,
              { backgroundColor: palette.bgFlat, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.avatarText, { color: palette.text }]}>
              {(item.sender_name || 'U').charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View
          style={[
            styles.bubble,
            isMe
              ? [
                  styles.bubbleMine,
                  {
                    backgroundColor: COLORS.primary,
                    borderColor: isDark ? '#E2E8F0' : '#0B0B0D',
                  },
                ]
              : [
                  styles.bubbleTheirs,
                  {
                    backgroundColor: palette.bgCard,
                    borderColor: palette.border,
                    borderLeftColor: COLORS.primary,
                  },
                ],
          ]}
        >
          {!isMe && item.sender_name ? (
            <Text style={[styles.senderName, { color: isDark ? palette.text : palette.primary }]}>
              {item.sender_name}
            </Text>
          ) : null}
          <Text style={[styles.bubbleText, { color: isMe ? COLORS.onPrimary : palette.text }]}>
            {item.text}
          </Text>
          <Text
            style={[
              styles.bubbleTime,
              TABULAR_NUMS,
              {
                color: isMe ? COLORS.onPrimary : palette.textSecondary,
              },
            ]}
          >
            {formatTime(item.created_at)}
          </Text>
        </View>
      </View>
    );
  };

  const isConnected = serviceWebSocket.isConnected;
  const canSend = Boolean(inputText.trim()) && !sending;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: palette.sunken, borderBottomColor: palette.border },
        ]}
      >
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Volver a la pantalla anterior"
          style={({ pressed }) => [
            styles.backBtn,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>

        <View style={styles.headerInfo}>
          <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
            {otherParticipantName || 'Chat del Servicio'}
          </Text>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusLed,
                {
                  backgroundColor: isConnected ? COLORS.amber : palette.border,
                  borderColor: isConnected ? '#0B0B0D' : palette.border,
                },
              ]}
            />
            <Text style={[styles.headerSubtitle, TABULAR_NUMS, { color: palette.textSecondary }]}>
              {isConnected ? 'EN LÍNEA' : 'CONECTANDO...'}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.headerIconTile,
            { backgroundColor: palette.bgFlat, borderColor: palette.border },
          ]}
        >
          <Ionicons name="chatbubbles-outline" size={20} color={palette.textSecondary} />
        </View>
      </View>

      {/* Messages */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={isDark ? palette.text : palette.primary} />
          <Text style={[styles.loadingText, { color: palette.textSecondary }]}>
            Cargando mensajes...
          </Text>
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View
            style={[
              styles.emptyIconTile,
              { backgroundColor: palette.bgFlat, borderColor: palette.border },
            ]}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={32} color={palette.textSecondary} />
          </View>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>Sin mensajes aún</Text>
          <Text style={[styles.emptySubtitle, { color: palette.textSecondary }]}>
            Envía un mensaje para coordinar el servicio
          </Text>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        />
      )}

      {/* Composer */}
      <View
        style={[
          styles.inputContainer,
          { backgroundColor: palette.sunken, borderTopColor: palette.border },
        ]}
      >
        <View style={styles.inputRow}>
          <TextInput
            style={[
              styles.textInput,
              {
                backgroundColor: palette.bgFlat,
                borderColor: palette.border,
                color: palette.text,
              },
            ]}
            placeholder="Escribe un mensaje..."
            placeholderTextColor={palette.textSecondary}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={2000}
            returnKeyType="send"
            onSubmitEditing={handleSend}
            blurOnSubmit={false}
            accessibilityLabel="Escribir mensaje de chat"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enviar mensaje"
            accessibilityState={{ disabled: !canSend }}
            style={({ pressed }) => [
              styles.sendBtn,
              {
                backgroundColor: canSend ? COLORS.primary : palette.surface,
                borderColor: canSend
                  ? isDark
                    ? '#E2E8F0'
                    : '#0B0B0D'
                  : palette.border,
                opacity: pressed && canSend ? 0.85 : 1,
              },
            ]}
            onPress={handleSend}
            disabled={!canSend}
          >
            <Ionicons
              name="send"
              size={18}
              color={canSend ? COLORS.onPrimary : palette.textSecondary}
            />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 56 : 40,
    paddingBottom: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerInfo: {
    flex: 1,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  statusLed: {
    width: 4,
    height: 12,
    borderRadius: 1,
    borderWidth: 1,
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    letterSpacing: 0.6,
  },
  headerIconTile: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIconTile: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  messagesList: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
  },
  bubbleRow: {
    flexDirection: 'row',
    marginBottom: 10,
    alignItems: 'flex-end',
  },
  bubbleRowLeft: {
    justifyContent: 'flex-start',
  },
  bubbleRowRight: {
    justifyContent: 'flex-end',
  },
  avatarTile: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: MONO_FONT,
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleMine: {
    borderBottomRightRadius: RADIUS.sharp,
  },
  bubbleTheirs: {
    borderBottomLeftRadius: RADIUS.sharp,
    borderLeftWidth: 3,
  },
  senderName: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 20,
  },
  bubbleTime: {
    fontSize: 10,
    fontFamily: MONO_FONT,
    marginTop: 5,
    textAlign: 'right',
  },
  inputContainer: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 30 : 12,
    borderTopWidth: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 108,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
