/// <reference types="npm:@types/react@18.3.1" />

// Invito: l'app oggi non invita nessuno. Pronta, per completezza.

import * as React from 'npm:react@18.3.1'
import { Button, Link, Text } from 'npm:@react-email/components@0.0.22'
import { Cornice, bottone, collegamento, testo } from './cornice.tsx'

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
}

export const InviteEmail = ({ siteName, siteUrl, confirmationUrl }: InviteEmailProps) => (
  <Cornice
    anteprima={`Un invito per te su ${siteName}`}
    titolo="Un invito per te"
    nota="Non te lo aspettavi? Ignora questa email."
  >
    <Text style={testo}>
      Ti hanno invitato su{' '}
      <Link href={siteUrl} style={collegamento}>
        {siteName}
      </Link>
      , i lavoretti di Genova sulla mappa. Tocca il bottone per accettare e
      creare il tuo account.
    </Text>
    <Button style={bottone} href={confirmationUrl}>
      Accetta l'invito
    </Button>
  </Cornice>
)

export default InviteEmail
