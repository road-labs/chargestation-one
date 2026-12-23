import { getPublicKey } from 'lib/ChargeStation/ocmf';
import { ChargeStationEventHandler } from 'lib/ChargeStation/eventHandlers';
import {
  SignedDataFormatter,
  writeStopTransaction,
} from 'lib/ChargeStation/eventHandlers/ocpp-16/send-stop-transaction';

// KSTAR wraps the OCMF in JSON, with the signed data in base64 and the public key as base64 of
// `oca:base16:asn1:<hex DER>`.
const kstarFormat: SignedDataFormatter = async (signedData, chargepoint) =>
  JSON.stringify({
    signedMeterData: btoa(signedData),
    encodingMethod: 'OCMF',
    signingMethod: '',
    publicKey: btoa(`oca:base16:asn1:${await getPublicKey(chargepoint)}`),
  });

const sendStopTransaction: ChargeStationEventHandler = ({
  chargepoint,
  session,
}) => writeStopTransaction(chargepoint, session, kstarFormat);

export default sendStopTransaction;
