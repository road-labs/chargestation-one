import DefaultOCPP16 from 'lib/ChargeStation/configurations/default-ocpp-16';
import { EventTypes as e } from 'lib/ChargeStation/eventHandlers/event-types';
import sendStatusNotificationFinishing from 'lib/ChargeStation/eventHandlers/ocpp-16/send-status-notification-finishing';
import sendStopTransaction from 'lib/ChargeStation/eventHandlers/ocpp-16/kstar/send-stop-transaction';

export default {
  ...DefaultOCPP16,
  [e.SessionStopInitiated]: [
    sendStatusNotificationFinishing,
    sendStopTransaction,
  ],
};
