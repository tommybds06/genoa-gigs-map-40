/// <reference types="npm:@types/react@18.3.1" />

// Accesso con un link al posto della password: l'app oggi non lo usa.

import * as React from 'npm:react@18.3.1'
import { Button, Text } from 'npm:@react-email/components@0.0.22'
import { Cornice, bottone, testo } from './cornice.tsx'

interface MagicLinkEmailProps {
  siteName: string
  confirmationUrl: string
}

export const MagicLinkEmail = ({ siteName, confirmationUrl }: MagicLinkEmailProps) => (
  <Cornice
    anteprima={`Il tuo link per entrare in ${siteName}`}
    titolo={`Entra in ${siteName}`}
    nota="Non l'hai chiesto tu? Ignora questa email."
  >
    <Text style={testo}>
      Tocca il bottone per entrare nel tuo account. Il link vale una volta
      sola.
    </Text>
    <Button style={bottone} href={confirmationUrl}>
      Entra
    </Button>
  </Cornice>
)

export default MagicLinkEmail
