/// <reference types="npm:@types/react@18.3.1" />

// IL MODELLO GENERICO «notifica» delle email dell'app (4 dicembre 2026):
// titolo, testo e il bottone «Apri Politask». Stessa cornice delle email
// di accesso. Il link vale solo se porta a politask.app: qualunque altro
// indirizzo diventa la home, così un'email nostra non manda mai altrove.

import * as React from 'npm:react@18.3.1'
import { Button, Text } from 'npm:@react-email/components@0.0.22'
import { Cornice, bottone, testo } from '../email-templates/cornice.tsx'
import type { TemplateEntry } from './registry.ts'

const HOME = 'https://politask.app/'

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
  link?: string
}

const Notifica = ({ titolo, testo: corpo, link }: Props) => (
  <Cornice
    anteprima={corpo || titolo || 'Hai una novità su Politask'}
    titolo={titolo || 'Hai una novità su Politask'}
    nota="Ricevi questa email perché hai un account su Politask."
  >
    {corpo ? <Text style={testo}>{corpo}</Text> : null}
    <Button style={bottone} href={linkSicuro(link)}>Apri Politask</Button>
  </Cornice>
)

export const template = {
  component: Notifica,
  subject: (d: Record<string, any>) => (typeof d.titolo === 'string' && d.titolo.trim()) || 'Hai una novità su Politask',
  displayName: 'Notifica',
  previewData: {
    titolo: 'Caffè Marea ti ha scelto',
    testo: 'Ha risposto alla tua candidatura per «Cameriere per sabato sera». Scrivigli in chat per mettervi d\'accordo.',
    link: 'https://politask.app/messaggi',
  },
} satisfies TemplateEntry
