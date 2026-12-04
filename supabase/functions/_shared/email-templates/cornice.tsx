/// <reference types="npm:@types/react@18.3.1" />

// LA CORNICE delle email di accesso (4 dicembre 2026): la carta di Politask
// attorno a ogni messaggio. Un posto solo per logo, colori e piede, così i
// sei modelli dicono solo le loro parole.
//
// I colori sono quelli dell'app (index.css): carta, foglio, filo, inchiostro.
// Il bottone è l'inchiostro arancio (#A7531B), che regge il testo bianco
// (4,66:1): il pastello no (2,07). Le email non sanno il ruolo di chi le
// riceve, quindi niente blu.
//
// ⚠️ Il logo è un PNG su politask.app: Gmail e Outlook non mostrano gli SVG.
// Si vede solo dopo «Publish → Update» in Lovable. Se cambia il disegno,
// nome nuovo (logo-email-v2.png): le app di posta lo tengono in memoria.
// ⚠️ Niente caratteri web: Gmail non li carica, e Apple Mail li chiederebbe a
// un altro dominio senza permesso. Caratteri di sistema.

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

const LOGO = 'https://politask.app/images/email/logo-email-v1.png'

const CARTA = '#F4EEE2'
const FOGLIO = '#FAF5E9'
const FILO = '#DACFB8'
const INCHIOSTRO = '#382D24'
const INCHIOSTRO_TENUE = '#746759'
const ARANCIO = '#A7531B'

const CARATTERI =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

interface CorniceProps {
  anteprima: string
  titolo: string
  nota: React.ReactNode
  children: React.ReactNode
}

export const Cornice = ({ anteprima, titolo, nota, children }: CorniceProps) => (
  <Html lang="it" dir="ltr">
    <Head>
      {/* Chiaro e basta: la carta non va ribaltata dal tema scuro. */}
      <meta name="color-scheme" content="light only" />
      <meta name="supported-color-schemes" content="light only" />
    </Head>
    <Preview>{anteprima}</Preview>
    <Body style={fondo}>
      <Container style={foglio}>
        <Img src={LOGO} width="132" height="51" alt="Politask" style={logo} />
        <Heading style={h1}>{titolo}</Heading>
        {children}
        <Hr style={linea} />
        <Text style={piede}>{nota}</Text>
      </Container>
      <Text style={firma}>
        Politask · i lavoretti di Genova, sulla mappa
        <br />
        Email automatica: le risposte non arrivano a nessuno.
      </Text>
    </Body>
  </Html>
)

const fondo = {
  backgroundColor: CARTA,
  fontFamily: CARATTERI,
  margin: '0',
  padding: '32px 12px',
}
const foglio = {
  backgroundColor: FOGLIO,
  border: `1px solid ${FILO}`,
  borderRadius: '20px',
  maxWidth: '480px',
  padding: '32px 28px 24px',
}
const logo = { display: 'block', margin: '0 0 28px' }
const h1 = {
  color: INCHIOSTRO,
  fontSize: '24px',
  fontWeight: 'bold' as const,
  lineHeight: '1.25',
  margin: '0 0 16px',
}
const linea = { borderColor: FILO, margin: '28px 0 16px' }
const piede = {
  color: INCHIOSTRO_TENUE,
  fontSize: '13px',
  lineHeight: '1.5',
  margin: '0',
}
const firma = {
  color: INCHIOSTRO_TENUE,
  fontSize: '12px',
  lineHeight: '1.5',
  margin: '20px auto 0',
  maxWidth: '480px',
  textAlign: 'center' as const,
}

// Gli stili che usano i modelli.
export const testo = {
  color: INCHIOSTRO,
  fontSize: '15px',
  lineHeight: '1.55',
  margin: '0 0 24px',
}
export const bottone = {
  backgroundColor: ARANCIO,
  borderRadius: '12px',
  color: '#ffffff',
  fontSize: '15px',
  fontWeight: 'bold' as const,
  padding: '14px 22px',
  textDecoration: 'none',
}
export const collegamento = { color: ARANCIO, textDecoration: 'underline' }
export const codice = {
  color: INCHIOSTRO,
  fontFamily: "'SFMono-Regular', Menlo, Consolas, monospace",
  fontSize: '28px',
  fontWeight: 'bold' as const,
  letterSpacing: '6px',
  margin: '0 0 24px',
}
