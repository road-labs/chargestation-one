import { sleep } from '../../../../utils/csv';
import { ChargeStationEventHandler } from 'lib/ChargeStation/eventHandlers';
import { StopTransactionRequest } from 'schemas/ocpp/1.6/StopTransaction';
import { signMeterReadings } from 'lib/ChargeStation/ocmf';
import ChargeStation, { Session } from 'lib/ChargeStation';
import { ChargeStationSetting, formatEnergyMeterReading } from 'lib/settings';

type Ocpp16SampledValue = NonNullable<
  StopTransactionRequest['transactionData']
>[number]['sampledValue'][number];

// Turns the signed OCMF into the SignedData value a model sends, for models that don't send it as it is.
export type SignedDataFormatter = (
  signedData: string,
  chargepoint: ChargeStation
) => Promise<string>;

export const writeStopTransaction = async (
  chargepoint: ChargeStation,
  session: Session,
  formatSignedData?: SignedDataFormatter
) => {
  chargepoint.sessions[session.connectorId].isStoppingSession = true;

  chargepoint.sessions[session.connectorId].tickInterval?.stop();
  await sleep(1000);

  if (!session.stopTime) {
    throw new Error('stopTime must be set');
  }

  const havePrivateKey = chargepoint.settings.privateKey !== '';
  const ocmfSigFormat = chargepoint.configuration.getVariableValue(
    'StopTransactionSignatureFormat'
  );

  const meterUnit = chargepoint.getSetting(
    ChargeStationSetting.EnergyActiveImportUnit
  ) as string;
  const startReading = formatEnergyMeterReading(0, meterUnit);
  const endReading = formatEnergyMeterReading(session.kwhElapsed, meterUnit);

  chargepoint.writeCall<StopTransactionRequest>(
    'StopTransaction',
    {
      idTag: session.options.uid,
      meterStop: Math.round(session.kwhElapsed * 1000),
      timestamp: session.stopTime.toISOString(),
      reason: 'EVDisconnected',
      transactionId: Number(session.transactionId),
      transactionData: [
        {
          timestamp: session.startTime.toISOString(),
          sampledValue: [
            {
              value: startReading.value,
              context: 'Transaction.Begin',
              format: 'Raw',
              measurand: 'Energy.Active.Import.Register',
              location: 'Outlet',
              unit: startReading.unit,
            },
            ...(havePrivateKey && ocmfSigFormat === 'SR'
              ? [
                  await signOcpp16TransactionStart(
                    session,
                    chargepoint,
                    formatSignedData
                  ),
                ]
              : []),
          ],
        },
        {
          timestamp: session.stopTime.toISOString(),
          sampledValue: [
            {
              value: endReading.value,
              context: 'Transaction.End',
              format: 'Raw',
              measurand: 'Energy.Active.Import.Register',
              location: 'Outlet',
              unit: endReading.unit,
            },
            {
              value: session.stateOfCharge.toString(),
              context: 'Transaction.End',
              location: 'EV',
              unit: 'Percent',
              measurand: 'SoC',
            },
            ...(havePrivateKey
              ? [
                  await signOcpp16TransactionEnd(
                    session,
                    chargepoint,
                    ocmfSigFormat === 'MR',
                    formatSignedData
                  ),
                ]
              : []),
          ],
        },
      ],
    },
    session
  );
};

const signOcpp16TransactionStart = async (
  session: Session,
  chargepoint: ChargeStation,
  formatSignedData?: SignedDataFormatter
): Promise<Ocpp16SampledValue> =>
  buildOcmfSampledValue(
    await signMeterReadings(chargepoint, session, { includeStart: true }),
    'Transaction.Begin',
    chargepoint,
    formatSignedData
  );

const signOcpp16TransactionEnd = async (
  session: Session,
  chargepoint: ChargeStation,
  includeStart: boolean,
  formatSignedData?: SignedDataFormatter
): Promise<Ocpp16SampledValue> =>
  buildOcmfSampledValue(
    await signMeterReadings(chargepoint, session, {
      includeStart,
      includeEnd: true,
    }),
    'Transaction.End',
    chargepoint,
    formatSignedData
  );

const buildOcmfSampledValue = async (
  signedData: string,
  context: Ocpp16SampledValue['context'],
  chargepoint: ChargeStation,
  formatSignedData?: SignedDataFormatter
): Promise<Ocpp16SampledValue> => ({
  value: formatSignedData
    ? await formatSignedData(signedData, chargepoint)
    : signedData,
  context,
  format: 'SignedData',
  measurand: 'Energy.Active.Import.Register',
  unit: 'Wh',
});

const sendStopTransaction: ChargeStationEventHandler = ({
  chargepoint,
  session,
}) => writeStopTransaction(chargepoint, session);

export default sendStopTransaction;
