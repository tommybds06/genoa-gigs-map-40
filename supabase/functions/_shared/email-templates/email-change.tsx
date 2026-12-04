/// <reference types="npm:@types/react@18.3.1" />

// Cambio dell'email dell'account. Supabase può mandarla sia al vecchio sia
// al nuovo indirizzo: il testo regge in tutti e due i casi.

import * as React from 'npm:react@18.3.1'
import { Button, Link, Text } from 'npm:@react-email/components@0.0.22'
import { Cornice, bottone, collegamento, testo } from './cornice.tsx'

interface EmailChangeEmailProps {
  siteName: string
  // `email` lo passa il gestore (auth-email-hook): resta nell'interfaccia
  // anche se il testo usa la vecchia e la nuova.
  oldEmail: string
  email: string
  newEmail: string
  confirmationUrl: string
}

export const EmailChangeEmail = ({
  siteName,
  oldEmail,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => (
  <Cornice
    anteprima={`Conferma la nuova email del tuo account ${siteName}`}
    titolo="Conferma la nuova email"
    nota={
      <>
        Non l'hai chiesto tu? Cambia subito la password e scrivici a{' '}
        <Link href="mailto:politaskgenova@gmail.com" style={collegamento}>
          politaskgenova@gmail.com
        </Link>
        .
      </>
    }
  >
    <Text style={testo}>
      Hai chiesto di cambiare l'email del tuo account {siteName} da{' '}
      <Link href={`mailto:${oldEmail}`} style={collegamento}>
        {oldEmail}
      </Link>{' '}
      a{' '}
      <Link href={`mailto:${newEmail}`} style={collegamento}>
        {newEmail}
      </Link>
      . Tocca il bottone per confermare.
    </Text>
    <Button style={bottone} href={confirmationUrl}>
      Conferma il cambio
    </Button>
  </Cornice>
)

export default EmailChangeEmail
