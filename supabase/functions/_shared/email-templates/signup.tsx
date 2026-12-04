/// <reference types="npm:@types/react@18.3.1" />

// Conferma l'email dopo l'iscrizione. Oggi NON parte: «Confirm email» è
// spento e chi si iscrive entra subito. Pronta se un giorno si accende.

import * as React from 'npm:react@18.3.1'
import { Button, Link, Text } from 'npm:@react-email/components@0.0.22'
import { Cornice, bottone, collegamento, testo } from './cornice.tsx'

interface SignupEmailProps {
  siteName: string
  siteUrl: string
  recipient: string
  confirmationUrl: string
}

export const SignupEmail = ({
  siteName,
  siteUrl,
  recipient,
  confirmationUrl,
}: SignupEmailProps) => (
  <Cornice
    anteprima={`Conferma la tua email e inizia a usare ${siteName}`}
    titolo="Conferma la tua email"
    nota={`Non hai creato tu un account su ${siteName}? Ignora questa email.`}
  >
    <Text style={testo}>
      Ci sei quasi: conferma che{' '}
      <Link href={`mailto:${recipient}`} style={collegamento}>
        {recipient}
      </Link>{' '}
      è la tua email e il tuo account su{' '}
      <Link href={siteUrl} style={collegamento}>
        {siteName}
      </Link>{' '}
      è pronto.
    </Text>
    <Button style={bottone} href={confirmationUrl}>
      Conferma l'email
    </Button>
  </Cornice>
)

export default SignupEmail
