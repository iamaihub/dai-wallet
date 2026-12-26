import React, { useEffect } from 'react';
import { Linking } from 'react-native';
import { addressFromDeeplink } from '../services/deeplink';
import { startLending } from '../services/cluster';

// Opening a space link on the phone leases this device's compute to that node.
export default function DeepLinkLease() {
  useEffect(() => {
    let live = true;
    const take = (url) => {
      const addr = addressFromDeeplink(url);
      if (!live || !addr) return;
      startLending(addr).catch(() => {});
    };
    Linking.getInitialURL().then(take).catch(() => {});
    const sub = Linking.addEventListener('url', (event) => take(event && event.url));
    return () => {
      live = false;
      if (sub && sub.remove) sub.remove();
    };
  }, []);
  return null;
}
