import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { solicitarAlmacenamientoPersistente } from '../utils/storage';

export interface PwaStatus {
  sinConexion: boolean;
  actualizacionDisponible: boolean;
  aplicarActualizacion: () => void;
}

export function usePwaStatus(): PwaStatus {
  const [sinConexion, setSinConexion] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [actualizacionDisponible, setActualizacionDisponible] = useState(false);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    // Solicitar almacenamiento persistente silenciosamente para proteger localStorage
    solicitarAlmacenamientoPersistente();

    const onOnline = () => setSinConexion(false);
    const onOffline = () => setSinConexion(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setActualizacionDisponible(true);
      },
      onOfflineReady() {
        // Listo para trabajar 100 % sin conexión
      },
    });
    updateSwRef.current = updateSW;

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const aplicarActualizacion = useCallback(() => {
    if (updateSwRef.current) {
      void updateSwRef.current(true);
    } else {
      window.location.reload();
    }
  }, []);

  return {
    sinConexion,
    actualizacionDisponible,
    aplicarActualizacion,
  };
}
