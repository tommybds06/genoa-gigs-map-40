export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      accettazioni: {
        Row: {
          azione: string
          documento: string
          id: string
          il: string
          user_id: string
          versione: string
        }
        ComputedFields: never
        Insert: {
          azione: string
          documento: string
          id?: string
          il?: string
          user_id: string
          versione: string
        }
        Update: {
          azione?: string
          documento?: string
          id?: string
          il?: string
          user_id?: string
          versione?: string
        }
        Relationships: [
          {
            foreignKeyName: "accettazioni_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          applicant_id: string
          created_at: string
          employer_name: string | null
          esito_motivo: string | null
          esito_visto: string | null
          fine_rimandata_il: string | null
          fine_segnalata_il: string | null
          id: string
          is_reviewed: boolean
          job_id: string
          job_title: string | null
          risposta_testo: string | null
          status: string
          svolto_al: string | null
          svolto_dal: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          created_at?: string
          employer_name?: string | null
          esito_motivo?: string | null
          esito_visto?: string | null
          fine_rimandata_il?: string | null
          fine_segnalata_il?: string | null
          id?: string
          is_reviewed?: boolean
          job_id: string
          job_title?: string | null
          risposta_testo?: string | null
          status?: string
          svolto_al?: string | null
          svolto_dal?: string | null
          updated_at?: string
        }
        Update: {
          applicant_id?: string
          created_at?: string
          employer_name?: string | null
          esito_motivo?: string | null
          esito_visto?: string | null
          fine_rimandata_il?: string | null
          fine_segnalata_il?: string | null
          id?: string
          is_reviewed?: boolean
          job_id?: string
          job_title?: string | null
          risposta_testo?: string | null
          status?: string
          svolto_al?: string | null
          svolto_dal?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "statistiche_annunci_test"
            referencedColumns: ["id"]
          },
        ]
      }
      blocchi: {
        Row: {
          bloccato: string
          chi_blocca: string
          creato_il: string
          id: string
        }
        ComputedFields: never
        Insert: {
          bloccato: string
          chi_blocca: string
          creato_il?: string
          id?: string
        }
        Update: {
          bloccato?: string
          chi_blocca?: string
          creato_il?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocchi_bloccato_fkey"
            columns: ["bloccato"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocchi_chi_blocca_fkey"
            columns: ["chi_blocca"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cartellini: {
        Row: {
          application_id: string
          assunto_il: string | null
          created_at: string
          cuore: boolean | null
          data_fine: string | null
          data_inizio: string | null
          employer_id: string
          esito_il: string | null
          giorni: number[] | null
          id: string
          job_id: string
          orari: string | null
          paga_importo: number | null
          paga_unita: string | null
          ultimo_controllo: string | null
          updated_at: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          assunto_il?: string | null
          created_at?: string
          cuore?: boolean | null
          data_fine?: string | null
          data_inizio?: string | null
          employer_id: string
          esito_il?: string | null
          giorni?: number[] | null
          id?: string
          job_id: string
          orari?: string | null
          paga_importo?: number | null
          paga_unita?: string | null
          ultimo_controllo?: string | null
          updated_at?: string
          worker_id: string
        }
        Update: {
          application_id?: string
          assunto_il?: string | null
          created_at?: string
          cuore?: boolean | null
          data_fine?: string | null
          data_inizio?: string | null
          employer_id?: string
          esito_il?: string | null
          giorni?: number[] | null
          id?: string
          job_id?: string
          orari?: string | null
          paga_importo?: number | null
          paga_unita?: string | null
          ultimo_controllo?: string | null
          updated_at?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cartellini_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cartellini_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cartellini_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cartellini_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "statistiche_annunci_test"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cartellini_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_utente: {
        Row: {
          chat_id: string
          fissata_il: string | null
          nascosta_il: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          fissata_il?: string | null
          nascosta_il?: string | null
          user_id: string
        }
        Update: {
          chat_id?: string
          fissata_il?: string | null
          nascosta_il?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_utente_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chat_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_utente_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          created_at: string
          employer_id: string
          id: string
          job_id: string | null
          lavoro_corrente: string | null
          unita_in: string | null
          updated_at: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employer_id: string
          id?: string
          job_id?: string | null
          lavoro_corrente?: string | null
          unita_in?: string | null
          updated_at?: string
          worker_id: string
        }
        Update: {
          created_at?: string
          employer_id?: string
          id?: string
          job_id?: string | null
          lavoro_corrente?: string | null
          unita_in?: string | null
          updated_at?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chats_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "statistiche_annunci_test"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_lavoro_corrente_fkey"
            columns: ["lavoro_corrente"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_lavoro_corrente_fkey"
            columns: ["lavoro_corrente"]
            isOneToOne: false
            referencedRelation: "statistiche_annunci_test"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_unita_in_fkey"
            columns: ["unita_in"]
            isOneToOne: false
            referencedRelation: "chat_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_unita_in_fkey"
            columns: ["unita_in"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chiamate: {
        Row: {
          chat_id: string
          chiamante: string
          chiamato: string
          creata_il: string
          finita_il: string | null
          giro: number
          id: string
          offerta: string | null
          risposta: string | null
          risposta_il: string | null
          stato: string
          viva_chiamante: string
          viva_chiamato: string | null
          chiamata_aperta: boolean | null
        }
        ComputedFields: "chiamata_aperta"
        Insert: {
          chat_id: string
          chiamante: string
          chiamato: string
          creata_il?: string
          finita_il?: string | null
          giro?: number
          id?: string
          offerta?: string | null
          risposta?: string | null
          risposta_il?: string | null
          stato?: string
          viva_chiamante?: string
          viva_chiamato?: string | null
        }
        Update: {
          chat_id?: string
          chiamante?: string
          chiamato?: string
          creata_il?: string
          finita_il?: string | null
          giro?: number
          id?: string
          offerta?: string | null
          risposta?: string | null
          risposta_il?: string | null
          stato?: string
          viva_chiamante?: string
          viva_chiamato?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chiamate_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chat_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chiamate_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chiamate_chiamante_fkey"
            columns: ["chiamante"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chiamate_chiamato_fkey"
            columns: ["chiamato"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      da_parte: {
        Row: {
          application_id: string | null
          creata_il: string
          employer_id: string
          id: string
          rifiutata_il: string | null
          tags: string[]
          titolo: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          creata_il?: string
          employer_id: string
          id?: string
          rifiutata_il?: string | null
          tags?: string[]
          titolo?: string
          worker_id: string
        }
        Update: {
          application_id?: string | null
          creata_il?: string
          employer_id?: string
          id?: string
          rifiutata_il?: string | null
          tags?: string[]
          titolo?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "da_parte_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "da_parte_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "da_parte_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      impostazioni_server: {
        Row: {
          chiave: string
          valore: string
        }
        ComputedFields: never
        Insert: {
          chiave: string
          valore: string
        }
        Update: {
          chiave?: string
          valore?: string
        }
        Relationships: []
      }
      iscrizioni_push: {
        Row: {
          auth: string | null
          creata_il: string
          endpoint: string
          id: string
          p256dh: string | null
          piattaforma: string
          usata_il: string
          utente_id: string
        }
        ComputedFields: never
        Insert: {
          auth?: string | null
          creata_il?: string
          endpoint: string
          id?: string
          p256dh?: string | null
          piattaforma?: string
          usata_il?: string
          utente_id: string
        }
        Update: {
          auth?: string | null
          creata_il?: string
          endpoint?: string
          id?: string
          p256dh?: string | null
          piattaforma?: string
          usata_il?: string
          utente_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iscrizioni_push_utente_id_fkey"
            columns: ["utente_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          area_raggio: number | null
          category: string | null
          created_at: string
          description: string | null
          giorni: number | null
          giorni_settimana: number | null
          id: string
          inizio_il: string | null
          is_demo: boolean
          lat: number | null
          lng: number | null
          modificato_il: string | null
          nascosto_il: string | null
          neighborhood: string | null
          opzione: string
          ore_giorno: number | null
          ore_settimana: number | null
          ore_totali: number | null
          owner_id: string
          paga_importo: number | null
          paga_lorda: boolean | null
          paga_tipo: string | null
          prezzo_allungamento: number | null
          prezzo_pacchetto: number | null
          prezzo_potenziamento: number | null
          price: string | null
          scade_il: string
          scadenza_vista: boolean
          schedule: string | null
          settimane: number | null
          status: string
          su_proposta: boolean
          tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_raggio?: number | null
          category?: string | null
          created_at?: string
          description?: string | null
          giorni?: number | null
          giorni_settimana?: number | null
          id?: string
          inizio_il?: string | null
          is_demo?: boolean
          lat?: number | null
          lng?: number | null
          modificato_il?: string | null
          nascosto_il?: string | null
          neighborhood?: string | null
          opzione?: string
          ore_giorno?: number | null
          ore_settimana?: number | null
          ore_totali?: number | null
          owner_id: string
          paga_importo?: number | null
          paga_lorda?: boolean | null
          paga_tipo?: string | null
          prezzo_allungamento?: number | null
          prezzo_pacchetto?: number | null
          prezzo_potenziamento?: number | null
          price?: string | null
          scade_il?: string
          scadenza_vista?: boolean
          schedule?: string | null
          settimane?: number | null
          status?: string
          su_proposta?: boolean
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          area_raggio?: number | null
          category?: string | null
          created_at?: string
          description?: string | null
          giorni?: number | null
          giorni_settimana?: number | null
          id?: string
          inizio_il?: string | null
          is_demo?: boolean
          lat?: number | null
          lng?: number | null
          modificato_il?: string | null
          nascosto_il?: string | null
          neighborhood?: string | null
          opzione?: string
          ore_giorno?: number | null
          ore_settimana?: number | null
          ore_totali?: number | null
          owner_id?: string
          paga_importo?: number | null
          paga_lorda?: boolean | null
          paga_tipo?: string | null
          prezzo_allungamento?: number | null
          prezzo_pacchetto?: number | null
          prezzo_potenziamento?: number | null
          price?: string | null
          scade_il?: string
          scadenza_vista?: boolean
          schedule?: string | null
          settimane?: number | null
          status?: string
          su_proposta?: boolean
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_url: string | null
          chat_id: string
          content: string
          created_at: string
          id: string
          is_read: boolean
          is_system: boolean
          nascosto_il: string | null
          proposta_id: string | null
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          chat_id: string
          content: string
          created_at?: string
          id?: string
          is_read?: boolean
          is_system?: boolean
          nascosto_il?: string | null
          proposta_id?: string | null
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          attachment_url?: string | null
          chat_id?: string
          content?: string
          created_at?: string
          id?: string
          is_read?: boolean
          is_system?: boolean
          nascosto_il?: string | null
          proposta_id?: string | null
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chat_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_proposta_id_fkey"
            columns: ["proposta_id"]
            isOneToOne: false
            referencedRelation: "proposte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moderatori: {
        Row: {
          creato_il: string
          utente_id: string
        }
        ComputedFields: never
        Insert: {
          creato_il?: string
          utente_id: string
        }
        Update: {
          creato_il?: string
          utente_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderatori_utente_id_fkey"
            columns: ["utente_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifiche: {
        Row: {
          aggiornata_il: string
          azione: string | null
          canali: string[]
          categoria: string
          chiave: string | null
          conteggio: number
          creata_il: string
          email_dopo: string | null
          email_inviata_il: string | null
          giorno: string
          id: string
          letta_il: string | null
          mostra_dal: string
          push_esito: string | null
          push_inviata_il: string | null
          riferimento: string | null
          testo: string
          tipo: string
          titolo: string
          utente_id: string
        }
        ComputedFields: never
        Insert: {
          aggiornata_il?: string
          azione?: string | null
          canali?: string[]
          categoria: string
          chiave?: string | null
          conteggio?: number
          creata_il?: string
          email_dopo?: string | null
          email_inviata_il?: string | null
          giorno: string
          id?: string
          letta_il?: string | null
          mostra_dal?: string
          push_esito?: string | null
          push_inviata_il?: string | null
          riferimento?: string | null
          testo: string
          tipo: string
          titolo: string
          utente_id: string
        }
        Update: {
          aggiornata_il?: string
          azione?: string | null
          canali?: string[]
          categoria?: string
          chiave?: string | null
          conteggio?: number
          creata_il?: string
          email_dopo?: string | null
          email_inviata_il?: string | null
          giorno?: string
          id?: string
          letta_il?: string | null
          mostra_dal?: string
          push_esito?: string | null
          push_inviata_il?: string | null
          riferimento?: string | null
          testo?: string
          tipo?: string
          titolo?: string
          utente_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifiche_utente_id_fkey"
            columns: ["utente_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      preferenze_notifiche: {
        Row: {
          aggiornate_il: string
          candidature: boolean
          chiamate: boolean
          messaggi: boolean
          promemoria: boolean
          scadenze: boolean
          utente_id: string
          vicini: boolean
        }
        ComputedFields: never
        Insert: {
          aggiornate_il?: string
          candidature?: boolean
          chiamate?: boolean
          messaggi?: boolean
          promemoria?: boolean
          scadenze?: boolean
          utente_id: string
          vicini?: boolean
        }
        Update: {
          aggiornate_il?: string
          candidature?: boolean
          chiamate?: boolean
          messaggi?: boolean
          promemoria?: boolean
          scadenze?: boolean
          utente_id?: string
          vicini?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "preferenze_notifiche_utente_id_fkey"
            columns: ["utente_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address_text: string | null
          area_raggio: number | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          eliminato_il: string | null
          experience: string | null
          full_name: string | null
          id: string
          identita_verificata: boolean
          identita_verificata_il: string | null
          is_demo: boolean
          is_onboarded: boolean | null
          lat: number | null
          level: number
          lng: number | null
          looking_for: string | null
          neighborhood: string | null
          photos: string[] | null
          piva_verificata: boolean
          piva_verificata_il: string | null
          role: Database["public"]["Enums"]["user_role"]
          social_links: Json | null
          tags: string[] | null
          tipo_employer: string | null
          updated_at: string
          username: string | null
          xp_points: number
        }
        ComputedFields: never
        Insert: {
          address_text?: string | null
          area_raggio?: number | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          eliminato_il?: string | null
          experience?: string | null
          full_name?: string | null
          id: string
          identita_verificata?: boolean
          identita_verificata_il?: string | null
          is_demo?: boolean
          is_onboarded?: boolean | null
          lat?: number | null
          level?: number
          lng?: number | null
          looking_for?: string | null
          neighborhood?: string | null
          photos?: string[] | null
          piva_verificata?: boolean
          piva_verificata_il?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          social_links?: Json | null
          tags?: string[] | null
          tipo_employer?: string | null
          updated_at?: string
          username?: string | null
          xp_points?: number
        }
        Update: {
          address_text?: string | null
          area_raggio?: number | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          eliminato_il?: string | null
          experience?: string | null
          full_name?: string | null
          id?: string
          identita_verificata?: boolean
          identita_verificata_il?: string | null
          is_demo?: boolean
          is_onboarded?: boolean | null
          lat?: number | null
          level?: number
          lng?: number | null
          looking_for?: string | null
          neighborhood?: string | null
          photos?: string[] | null
          piva_verificata?: boolean
          piva_verificata_il?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          social_links?: Json | null
          tags?: string[] | null
          tipo_employer?: string | null
          updated_at?: string
          username?: string | null
          xp_points?: number
        }
        Relationships: []
      }
      profili_riservati: {
        Row: {
          area_lat: number | null
          area_lng: number | null
          area_raggio: number | null
          created_at: string
          data_nascita: string | null
          id: string
          maggiorenne_confermato_il: string | null
          partita_iva: string | null
          piva_nome_vies: string | null
          quartiere: string | null
          spostamento_est_m: number | null
          spostamento_nord_m: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_lat?: number | null
          area_lng?: number | null
          area_raggio?: number | null
          created_at?: string
          data_nascita?: string | null
          id: string
          maggiorenne_confermato_il?: string | null
          partita_iva?: string | null
          piva_nome_vies?: string | null
          quartiere?: string | null
          spostamento_est_m?: number | null
          spostamento_nord_m?: number | null
          updated_at?: string
        }
        Update: {
          area_lat?: number | null
          area_lng?: number | null
          area_raggio?: number | null
          created_at?: string
          data_nascita?: string | null
          id?: string
          maggiorenne_confermato_il?: string | null
          partita_iva?: string | null
          piva_nome_vies?: string | null
          quartiere?: string | null
          spostamento_est_m?: number | null
          spostamento_nord_m?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profili_riservati_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      proposte: {
        Row: {
          application_id: string | null
          chat_id: string | null
          creata_il: string
          data_fine: string | null
          data_inizio: string
          employer_id: string
          id: string
          job_id: string | null
          nota: string | null
          orari: string | null
          paga_importo: number | null
          paga_unita: string | null
          risposta_il: string | null
          stato: string
          tags: string[]
          titolo: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          chat_id?: string | null
          creata_il?: string
          data_fine?: string | null
          data_inizio: string
          employer_id: string
          id?: string
          job_id?: string | null
          nota?: string | null
          orari?: string | null
          paga_importo?: number | null
          paga_unita?: string | null
          risposta_il?: string | null
          stato?: string
          tags?: string[]
          titolo: string
          worker_id: string
        }
        Update: {
          application_id?: string | null
          chat_id?: string | null
          creata_il?: string
          data_fine?: string | null
          data_inizio?: string
          employer_id?: string
          id?: string
          job_id?: string | null
          nota?: string | null
          orari?: string | null
          paga_importo?: number | null
          paga_unita?: string | null
          risposta_il?: string | null
          stato?: string
          tags?: string[]
          titolo?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposte_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposte_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chat_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposte_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposte_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposte_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposte_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "statistiche_annunci_test"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposte_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quartieri: {
        Row: {
          lat: number
          lng: number
          nome: string
        }
        ComputedFields: never
        Insert: {
          lat: number
          lng: number
          nome: string
        }
        Update: {
          lat?: number
          lng?: number
          nome?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          employer_id: string
          id: string
          job_id: string
          nascosto_il: string | null
          rating: number
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          employer_id: string
          id?: string
          job_id: string
          nascosto_il?: string | null
          rating: number
          worker_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          employer_id?: string
          id?: string
          job_id?: string
          nascosto_il?: string | null
          rating?: number
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "statistiche_annunci_test"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      segnalazioni: {
        Row: {
          autore_id: string | null
          copia: NonNullable<Json>
          creata_il: string
          decisa_il: string | null
          deciso_da: string | null
          id: string
          motivo: string
          nota: string | null
          oggetto_id: string
          segnalato_id: string | null
          stato: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          autore_id?: string | null
          copia?: NonNullable<Json>
          creata_il?: string
          decisa_il?: string | null
          deciso_da?: string | null
          id?: string
          motivo: string
          nota?: string | null
          oggetto_id: string
          segnalato_id?: string | null
          stato?: string
          tipo: string
        }
        Update: {
          autore_id?: string | null
          copia?: NonNullable<Json>
          creata_il?: string
          decisa_il?: string | null
          deciso_da?: string | null
          id?: string
          motivo?: string
          nota?: string | null
          oggetto_id?: string
          segnalato_id?: string | null
          stato?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "segnalazioni_autore_id_fkey"
            columns: ["autore_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "segnalazioni_deciso_da_fkey"
            columns: ["deciso_da"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "segnalazioni_segnalato_id_fkey"
            columns: ["segnalato_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      statistiche_annunci: {
        Row: {
          aggiornate_il: string
          aperture: number
          job_id: string
          viste: number
        }
        ComputedFields: never
        Insert: {
          aggiornate_il?: string
          aperture?: number
          job_id: string
          viste?: number
        }
        Update: {
          aggiornate_il?: string
          aperture?: number
          job_id?: string
          viste?: number
        }
        Relationships: [
          {
            foreignKeyName: "statistiche_annunci_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "statistiche_annunci_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "statistiche_annunci_test"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      chat_overview: {
        Row: {
          application_status: string | null
          created_at: string | null
          employer_avatar_url: string | null
          employer_full_name: string | null
          employer_id: string | null
          employer_photos: string[] | null
          id: string | null
          job_id: string | null
          job_tags: string[] | null
          job_title: string | null
          last_message_content: string | null
          last_message_created_at: string | null
          last_message_has_attachment: boolean | null
          last_message_is_system: boolean | null
          last_message_sender_id: string | null
          unread_for_employer: number | null
          unread_for_worker: number | null
          updated_at: string | null
          worker_avatar_url: string | null
          worker_full_name: string | null
          worker_id: string | null
          worker_photos: string[] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "chats_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["last_message_sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      statistiche_annunci_test: {
        Row: {
          aperture: number | null
          candidature: number | null
          created_at: string | null
          id: string | null
          opzione: string | null
          prezzo_allungamento: number | null
          prezzo_pacchetto: number | null
          prezzo_potenziamento: number | null
          scade_il: string | null
          title: string | null
          viste: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      annuncio_bloccato: { Args: { p_job: string }; Returns: boolean }
      annuncio_con_lavoro: { Args: { p_annuncio: string }; Returns: boolean }
      anteprima_notifica_messaggio: {
        Args: { p_allegato: string; p_contenuto: string }
        Returns: string
      }
      apri_chat: { Args: { p_candidatura: string }; Returns: string }
      batti_chiamata: {
        Args: { p_id: string }
        Returns: {
          chat_id: string
          chiamante: string
          chiamato: string
          creata_il: string
          finita_il: string | null
          giro: number
          id: string
          offerta: string | null
          risposta: string | null
          risposta_il: string | null
          stato: string
          viva_chiamante: string
          viva_chiamato: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "chiamate"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      blocco_con: { Args: { p_altro: string }; Returns: boolean }
      cambia_lavoro_chat: {
        Args: { p_chat: string; p_job: string }
        Returns: undefined
      }
      cerca_messaggi: {
        Args: { p_testo: string }
        Returns: {
          attachment_url: string | null
          chat_id: string
          content: string
          created_at: string
          id: string
          is_read: boolean
          is_system: boolean
          nascosto_il: string | null
          proposta_id: string | null
          reply_to_id: string | null
          sender_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      chat_da_cancellare: { Args: { p_utente: string }; Returns: string[] }
      chiama: { Args: { p_chat: string }; Returns: string }
      chiama_invio_notifiche: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      chiamata_aperta: {
        Args: {
          c: Omit<
            Database["public"]["Tables"]["chiamate"]["Row"],
            Database["public"]["Tables"]["chiamate"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      chiamata_in_arrivo: {
        Args: Record<PropertyKey, never>
        Returns: {
          chat_id: string
          chiamante: string
          chiamato: string
          creata_il: string
          finita_il: string | null
          giro: number
          id: string
          offerta: string | null
          risposta: string | null
          risposta_il: string | null
          stato: string
          viva_chiamante: string
          viva_chiamato: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "chiamate"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      chiudi_annuncio: {
        Args: {
          p_annuncio: string
          p_da_parte?: string[]
          p_messaggio?: string
        }
        Returns: number
      }
      chiudi_chiamata: {
        Args: { p_id: string; p_nessuno?: boolean }
        Returns: undefined
      }
      chiudi_chiamate_morte: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      chiudi_lavori_scaduti: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      concludi_lavoro: {
        Args: { p_al?: string; p_candidatura: string; p_dal?: string }
        Returns: undefined
      }
      crea_notifica: {
        Args: {
          p_azione?: string
          p_chiave?: string
          p_modo?: string
          p_riferimento?: string
          p_testo: string
          p_testo_gruppo?: string
          p_tipo: string
          p_titolo: string
          p_utente: string
        }
        Returns: string
      }
      decidi_segnalazione: {
        Args: { p_esito: string; p_oggetto: string; p_tipo: string }
        Returns: number
      }
      distanza_m: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      e_moderatore: { Args: { p_utente?: string }; Returns: boolean }
      elimina_dati_account: { Args: { p_utente: string }; Returns: undefined }
      elimina_messaggio: { Args: { p_messaggio: string }; Returns: string }
      fine_chiamata: {
        Args: { p_id: string; p_stato: string }
        Returns: undefined
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      giorno_in_parole: { Args: { p: string }; Returns: string }
      ho_candidatura: { Args: { p_job: string }; Returns: boolean }
      ho_trovato: {
        Args: {
          p_annuncio: string
          p_da_parte?: string[]
          p_messaggio?: string
          p_scelte: string[]
        }
        Returns: number
      }
      metti_da_parte: { Args: { p_candidatura: string }; Returns: boolean }
      motivo_segnalazione: { Args: { p_motivo: string }; Returns: string }
      nome_di: { Args: { p_utente: string }; Returns: string }
      non_mi_interessa: { Args: { p_employer: string }; Returns: undefined }
      non_vuole_contatti: {
        Args: { p_candidata_il: string; p_worker: string }
        Returns: boolean
      }
      notifica_di_prova: { Args: Record<PropertyKey, never>; Returns: string }
      notifiche_a_orario: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      offri_chiamata: {
        Args: { p_id: string; p_offerta: string }
        Returns: number
      }
      orario_silenzio: { Args: { t: string }; Returns: string }
      preferenza_notifiche: {
        Args: { p_categoria: string; p_utente: string }
        Returns: boolean
      }
      proponi_lavoro: {
        Args: {
          p_data_fine?: string
          p_data_inizio: string
          p_nota?: string
          p_orari?: string
          p_paga_importo?: number
          p_paga_unita?: string
          p_tags: string[]
          p_titolo: string
          p_worker: string
        }
        Returns: string
      }
      prova_gratuita: { Args: Record<PropertyKey, never>; Returns: boolean }
      pulizia_accettazioni: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      pulizia_dati: { Args: Record<PropertyKey, never>; Returns: Json }
      quartiere_vicino: {
        Args: { p_lat: number; p_lng: number }
        Returns: string
      }
      recensibile: { Args: { p_job: string }; Returns: string }
      registra_accettazioni: { Args: { p_voci: Json }; Returns: number }
      registra_apertura: { Args: { annuncio: string }; Returns: undefined }
      registra_dispositivo: {
        Args: {
          p_auth?: string
          p_endpoint: string
          p_p256dh?: string
          p_piattaforma: string
        }
        Returns: undefined
      }
      registra_viste: { Args: { annunci: string[] }; Returns: undefined }
      richiamabile: { Args: { p_worker: string }; Returns: boolean }
      rimanda_fine: { Args: { p_candidatura: string }; Returns: undefined }
      rispondi_annunci_scaduti: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      rispondi_chiamata: {
        Args: { p_giro: number; p_id: string; p_risposta: string }
        Returns: undefined
      }
      rispondi_proposta: {
        Args: { p_accetto: boolean; p_proposta: string }
        Returns: undefined
      }
      ritira_proposta: { Args: { p_proposta: string }; Returns: undefined }
      ruolo_annuncio: {
        Args: { p_tags: string[]; p_titolo: string }
        Returns: string
      }
      scrive_un_utente: { Args: Record<PropertyKey, never>; Returns: boolean }
      segna_da_parte: { Args: { p_candidatura: string }; Returns: boolean }
      segna_invio_impossibile: {
        Args: { p_motivo: string }
        Returns: undefined
      }
      segnala_fine: { Args: { p_candidatura: string }; Returns: string }
      sono_moderatore: { Args: Record<PropertyKey, never>; Returns: boolean }
      stato_blocco: { Args: { p_altro: string }; Returns: string }
      testo_paga: {
        Args: { p_importo: number; p_lorda: boolean; p_tipo: string }
        Returns: string
      }
      testo_per_cercare: { Args: { p_testo: string }; Returns: string }
      togli_da_parte: { Args: { p_worker: string }; Returns: undefined }
    }
    Enums: {
      user_role: "worker" | "employer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      user_role: ["worker", "employer"],
    },
  },
} as const
