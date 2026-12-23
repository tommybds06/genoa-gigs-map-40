/// <reference types="npm:@types/react@18.3.1" />

// IL MODELLO GENERICO «notifica» delle email dell'app (4 dicembre 2026):
// titolo, testo, una riga d'invito e il bottone «Apri Politask». Stessa
// cornice delle email di accesso. Lo usa `invia-notifiche` per tutte le
// email delle notifiche: titolo e testo sono quelli della notifica, scritti dal
// database (per i messaggi il testo non c'è, vedi `perEmail`).
// Il link vale solo se porta a politask.app: qualunque altro indirizzo
// diventa la home, così un'email nostra non manda mai altrove.

import * as React from 'npm:react@18.3.1'
import { Button, Text } from 'npm:@react-email/components@0.0.22'
import { Cornice, bottone, testo } from '../email-templates/cornice.tsx'
import type { TemplateEntry } from './registry.ts'

const HOME = 'https://politask.app/'

// Testo seguito dall'invito: le due righe stanno insieme.
const testoStretto = { ...testo, margin: '0 0 8px' }

function linkSicuro(link?: string): string {
  try {
    const u = new URL(link ?? '')
    if (u.protocol === 'https:' && (u.hostname === 'politask.app' || u.hostname.endsWith('.politask.app'))) {
      return u.toString()
    }
  } catch { /* link mancante o non valido */ }
  return HOME
}

interface Props {
  titolo?: string
  testo?: string
  /** Una riga facoltativa sotto il testo: cosa si trova aprendo l'app. */
  invito?: string
  link?: string
}

const Notifica = ({ titolo, testo: corpo, invito, link }: Props) => (
  <Cornice
    anteprima={corpo || titolo || 'Hai una novità su Politask'}
    titolo={titolo || 'Hai una novità su Politask'}
    nota="Quali avvisi ricevere lo scegli nelle Impostazioni dell'app."
  >
    {corpo ? <Text style={invito ? testoStretto : testo}>{corpo}</Text> : null}
    {invito ? <Text style={testo}>{invito}</Text> : null}
    <Button style={bottone} href={linkSicuro(link)}>Apri Politask</Button>
  </Cornice>
)

export const template = {
  component: Notifica,
  subject: (d: Record<string, any>) => (typeof d.titolo === 'string' && d.titolo.trim()) || 'Hai una novità su Politask',
  displayName: 'Notifica',
  // Come arriva davvero: titolo e testo della notifica «scelto».
  previewData: {
    titolo: 'Caffè Marea ti ha scelto per Cameriere',
    testo: 'Cameriere per sabato sera',
    invito: "Nell'app trovi i dettagli e la chat.",
    link: 'https://politask.app/',
  },
} satisfies TemplateEntry
