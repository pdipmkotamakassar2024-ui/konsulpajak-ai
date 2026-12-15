"use client";

import { useRef, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { ChatAttachment, QuotaStatus } from "@/lib/chat/types";
import { stripDataUrlPrefix, validateAttachmentList } from "@/lib/chat/attachments";

interface ChatInputBarProps {
  onSend: (message: string, attachments?: ChatAttachment[]) => void | Promise<void>;
  isLoading: boolean;
  quota?: QuotaStatus | null;
}

export default function ChatInputBar({ onSend, isLoading, quota }: ChatInputBarProps) {
  const [value, setValue] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const initialValueRef = useRef("");
  const [isSpeechSupported, setIsSpeechSupported] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      setIsSpeechSupported(!!SpeechRecognition);
    }
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "24px";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [value]);

  // Clean up object URLs to avoid memory leaks
  useEffect(() => {
    return () => {
      previews.forEach(url => URL.revokeObjectURL(url));
    };
  }, [previews]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      const validationError = validateAttachmentList([...files, ...newFiles]);
      if (validationError) {
        window.alert(validationError);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      setFiles(prev => [...prev, ...newFiles]);
      
      const newPreviews = newFiles.map(file => URL.createObjectURL(file));
      setPreviews(prev => [...prev, ...newPreviews]);
    }
    // Reset file input so same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
    setPreviews(prev => {
      const newPreviews = [...prev];
      URL.revokeObjectURL(newPreviews[index]);
      newPreviews.splice(index, 1);
      return newPreviews;
    });
  };

  const fileToAttachment = (file: File) =>
    new Promise<ChatAttachment>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          name: file.name,
          type: file.type,
          size: file.size,
          data: stripDataUrlPrefix(String(reader.result || "")),
        });
      };
      reader.onerror = () => reject(new Error(`Gagal membaca file ${file.name}`));
      reader.readAsDataURL(file);
    });

  const handleSend = async () => {
    const trimmed = value.trim();
    if ((!trimmed && files.length === 0) || isLoading || isPreparing) return;

    const validationError = validateAttachmentList(files);
    if (validationError) {
      window.alert(validationError);
      return;
    }
    
    try {
      setIsPreparing(true);
      const attachments = files.length > 0 ? await Promise.all(files.map(fileToAttachment)) : undefined;
      await onSend(trimmed, attachments);
    } catch (error: any) {
      window.alert(error?.message || "Gagal menyiapkan lampiran.");
      return;
    } finally {
      setIsPreparing(false);
    }
    
    setValue("");
    setFiles([]);
    previews.forEach(url => URL.revokeObjectURL(url));
    setPreviews([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = "24px";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "id-ID";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setValue((initialValueRef.current + " " + transcript).trim());
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    initialValueRef.current = value;
    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  };

  return (
    <div className="chat-input-wrapper" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      {/* File Previews Area */}
      {previews.length > 0 && (
        <div style={{ 
          display: 'flex', gap: '10px', flexWrap: 'wrap', 
          maxWidth: '760px', width: '100%', marginBottom: '12px',
          padding: '0 12px'
        }}>
          {previews.map((previewUrl, i) => {
            const isImage = files[i]?.type.startsWith('image/');
            return (
            <div key={i} style={{ 
              position: 'relative', width: '64px', height: '64px', 
              borderRadius: '8px', overflow: 'hidden',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              border: '1px solid var(--border)'
            }}>
              {isImage ? (
                <Image src={previewUrl} alt={`Preview ${i}`} fill style={{ objectFit: 'cover' }} />
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: '10px', textAlign: 'center', padding: '4px', background: 'var(--bg-surface-2)', wordBreak: 'break-word' }}>
                  📄 {files[i]?.name.slice(0,10) + (files[i]?.name.length > 10 ? '...' : '')}
                </div>
              )}
              <button
                onClick={() => removeFile(i)}
                style={{
                  position: 'absolute', top: '2px', right: '2px',
                  background: 'rgba(0,0,0,0.6)', color: 'white',
                  border: 'none', borderRadius: '50%', width: '20px', height: '20px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', fontSize: '12px'
                }}
                aria-label="Hapus lampiran"
              >
                ✕
              </button>
            </div>
            );
          })}
        </div>
      )}

      {quota && quota.tier !== "pro" && quota.chat.limit !== null && (
        <div
          style={{
            maxWidth: "760px",
            width: "100%",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "0 14px 6px",
            fontSize: "11.5px",
            color: quota.chat.remaining === 0 ? "#DC2626" : "var(--text-faint)",
          }}
        >
          <span>
            {quota.chat.remaining === 0 ? (
              <>
                Kuota habis ({quota.chat.used}/{quota.chat.limit}) —{" "}
                <Link href="/harga" style={{ color: "var(--primary-dark)", fontWeight: 600, textDecoration: "underline" }}>
                  lihat Paket Pro
                </Link>
              </>
            ) : (
              `Pertanyaan ke-${Math.min(quota.chat.used + 1, quota.chat.limit)} dari ${quota.chat.limit} (${quota.tier === "guest" ? "Tamu" : "Gratis"})`
            )}
          </span>
          {quota.tier === "guest" && (
            <Link href="/login" style={{ color: "var(--primary-dark)", fontWeight: 600, textDecoration: "none" }}>
              Login Google (5 kuota)
            </Link>
          )}
        </div>
      )}

      <div className="chat-input-bar" style={{ maxWidth: "760px", width: "100%" }}>
        {/* Hidden File Input */}
        <input 
          id="chat-file-input"
          name="attachments"
          aria-label="Pilih file lampiran"
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileSelect} 
          accept="image/*,application/pdf" 
          multiple
          style={{ display: 'none' }}
        />
        
        {/* Attachment button */}
        <button
          id="attach-file-btn"
          className="input-icon-btn"
          title="Upload dokumen/gambar"
          aria-label="Upload dokumen"
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading || isPreparing}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
          </svg>
        </button>

        {/* Mic button for Voice Note */}
        {isSpeechSupported && (
          <button
            className="input-icon-btn"
            title={isRecording ? "Hentikan merekam" : "Mulai merekam suara (Voice Note)"}
            aria-label="Voice Note"
            onClick={toggleRecording}
            disabled={isLoading || isPreparing}
            style={{ color: isRecording ? "#ef4444" : "inherit" }}
          >
            {isRecording ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: "pulse 1.5s infinite" }}>
                <rect x="6" y="6" width="12" height="12" rx="2" ry="2" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
            )}
          </button>
        )}

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          id="chat-input"
          name="message"
          className="chat-textarea"
          placeholder="Tanya apa saja tentang pajak Indonesia…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          disabled={isLoading || isPreparing}
          aria-label="Input pertanyaan pajak"
        />

        {/* Right actions */}
        <div className="chat-input-actions">
          {/* Char count if getting long */}
          {value.length > 200 && (
            <span style={{ fontSize: "11px", color: "var(--text-faint)", flexShrink: 0 }}>
              {value.length}
            </span>
          )}

          {/* Send button */}
          <button
            id="send-message-btn"
            className="send-btn"
            onClick={handleSend}
            disabled={(!value.trim() && files.length === 0) || isLoading || isPreparing}
            title="Kirim (Enter)"
            aria-label="Kirim pesan"
          >
            {isLoading || isPreparing ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: "spin 1s linear infinite" }}>
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Disclaimer */}
      <p className="input-disclaimer">
        KonsulPajak AI dapat membuat kesalahan. Verifikasi informasi penting dengan konsultan berlisensi.&nbsp;
        <a href="/privasi" style={{ color: "var(--text-faint)", textDecoration: "underline", textUnderlineOffset: "2px" }}>
          Privasi
        </a>
      </p>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.1); opacity: 0.7; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
