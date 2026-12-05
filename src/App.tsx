/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Printer, 
  Smartphone, 
  Store, 
  Utensils, 
  Fuel, 
  Plus, 
  Trash2, 
  QrCode, 
  Camera, 
  Settings,
  Download,
  Bluetooth,
  ChevronRight,
  Info,
  Upload,
  Scissors,
  Sliders,
  ChevronLeft,
  Sparkles,
  CheckCircle,
  RefreshCw,
  Eye,
  FileText,
  Coffee,
  Pizza,
  Flame,
  Wine,
  Lock,
  Unlock,
  User,
  Shield,
  LogOut,
  Key,
  EyeOff,
  History,
  Calendar,
  Edit,
  Copy,
  IndianRupee,
  Clock,
  FileDown,
  Fingerprint,
  Save,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import confetti from 'canvas-confetti';
import html2canvas from 'html2canvas';
import { ENERGY_LEVELS, DEFAULT_ENERGY, SPEED_LEVELS, DEFAULT_SPEED, setCatPrinterSpeed } from './lib/catPrinterProtocol';

// Waits for every <img> inside a container to finish loading (or fail) before
// resolving. html2canvas captures whatever is currently painted — if a
// custom-uploaded logo's <img> hasn't finished loading yet, it captures as
// blank/missing instead of waiting for it.
const waitForImagesToLoad = (container: HTMLElement): Promise<void> => {
  const images = Array.from(container.querySelectorAll('img'));
  if (images.length === 0) return Promise.resolve();
  return Promise.all(images.map(async img => {
    if (!img.complete) {
      await new Promise<void>(resolve => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });
    }
    try { if (typeof img.decode === 'function') await img.decode(); } catch { /* WebView fallback */ }
  })).then(() => undefined);
};
import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';

import { BillType, ReceiptData, ReceiptItem, PetrolCompany, HistoryItem } from './types';
import { ThermalPrinter } from './lib/printer';
import { PETROL_LOGOS, COMMON_ADDRESSES } from './constants';

const INITIAL_ITEMS: ReceiptItem[] = [
  { id: '1', name: 'Sample Item 1', quantity: 1, rate: 100, total: 100 }
];

export default function App() {
  const [activeTab, handleTabChangeInternal] = useState<BillType>('MART');
  const [data, setData] = useState<ReceiptData>({
    type: 'MART',
    companyName: 'EXPRESS MART',
    address: COMMON_ADDRESSES.MART,
    phone: '9876543210',
    gstNumber: '29AAAAA0000A1Z5',
    date: new Date().toISOString().split('T')[0],
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
    billNumber: String(Math.floor(1000 + Math.random() * 9000)),
    items: INITIAL_ITEMS,
    subtotal: 100,
    taxLabel: 'GST',
    taxRate: 0,
    taxAmount: 0,
    total: 100,
    paymentMode: 'CASH',
    fontSize: 'medium',
    fontStyle: 'bold',
    showGst: true,
    showPhone: true,
    petrolDetails: {
      company: 'JIO_BP',
      format: 'OLD',
      transactionId: '',
      dealerName: 'HPCL',
      density: 835.7,
      preset: 'NON PRESET',
      telNo: '7633481',
      receiptNo: '6563',
      fccId: '',
      fipNo: '',
      nozzleNo: '',
      product: 'Petrol',
      ratePerLtr: 93.85,
      volumeLtr: 6.18,
      amount: 580,
      vehType: 'Petrol',
      vehicleNumber: '',
      customerName: '',
      lstNo: '',
      vatNo: '',
      attendantId: 'not available'
    }
  });

  const [printer, setPrinter] = useState<ThermalPrinter | null>(null);
  const [isPrinterConnected, setIsPrinterConnected] = useState(false);
  
  // --- Bluetooth Configuration State ---
  const [customServiceUuid, setCustomServiceUuid] = useState<string>(() => {
    return localStorage.getItem('dangi_custom_service_uuid') || '';
  });
  const [customCharacteristicUuid, setCustomCharacteristicUuid] = useState<string>(() => {
    return localStorage.getItem('dangi_custom_characteristic_uuid') || '';
  });
  const [showBluetoothSettingsModal, setShowBluetoothSettingsModal] = useState(false);
  const [showMobilePreviewModal, setShowMobilePreviewModal] = useState(false);
  const [bluetoothConnectionError, setBluetoothConnectionError] = useState<string>('');

  const [bleChunkSize, setBleChunkSize] = useState<number>(() => {
    return Number(localStorage.getItem('dangi_ble_chunk_size')) || 64;
  });
  const [bleDelayMs, setBleDelayMs] = useState<number>(() => {
    const saved = localStorage.getItem('dangi_ble_delay_ms');
    return saved !== null ? Number(saved) : 20;
  });
  const [catEnergy, setCatEnergy] = useState<number>(() => {
    const saved = Number(localStorage.getItem('dangi_cat_energy_v2'));
    return Object.values(ENERGY_LEVELS).includes(saved) ? saved : DEFAULT_ENERGY;
  });
  const [catSpeed, setCatSpeed] = useState<number>(() => {
    const saved = localStorage.getItem('dangi_cat_speed');
    const n = saved === null ? DEFAULT_SPEED : Number(saved);
    return Object.values(SPEED_LEVELS).includes(n) ? n : DEFAULT_SPEED;
  });
  setCatPrinterSpeed(catSpeed);
  const [bleForceWriteWithResponse, setBleForceWriteWithResponse] = useState<boolean>(() => {
    return localStorage.getItem('dangi_ble_force_write') === 'true';
  });
  const [bleUseCrLf, setBleUseCrLf] = useState<boolean>(() => {
    return localStorage.getItem('dangi_ble_use_crlf') !== 'false';
  });
  const [bleSendCutCommand, setBleSendCutCommand] = useState<boolean>(() => {
    return localStorage.getItem('dangi_ble_send_cut') === 'true'; // Default false for safe printer compatibility
  });

  const [printerProtocol, setPrinterProtocol] = useState<'esc-pos' | 'cat-printer'>(() => {
    return (localStorage.getItem('dangi_printer_protocol') as 'esc-pos' | 'cat-printer') || 'esc-pos';
  });

  // Keep printer instance properties in sync with user settings
  useEffect(() => {
    if (printer) {
      printer.chunkSize = bleChunkSize;
      printer.delayMs = bleDelayMs;
      printer.forceWriteWithResponse = bleForceWriteWithResponse;
      printer.useCrLf = bleUseCrLf;
      printer.sendCutCommand = bleSendCutCommand;
      printer.setCatPrinterEnergy(catEnergy);
    }
  }, [printer, bleChunkSize, bleDelayMs, bleForceWriteWithResponse, bleUseCrLf, bleSendCutCommand, catEnergy]);

  // Active GATT Discovery and Live-Override States
  const [activeServiceUuid, setActiveServiceUuid] = useState<string>('');
  const [activeCharacteristicUuid, setActiveCharacteristicUuid] = useState<string>('');
  const [availableServices, setAvailableServices] = useState<string[]>([]);
  const [availableCharacteristics, setAvailableCharacteristics] = useState<any[]>([]);

  const handleSwitchService = async (serviceUuid: string) => {
    if (!printer) return;
    try {
      await printer.setServiceByUuid(serviceUuid);
      setActiveServiceUuid(printer.connectedServiceUuid);
      setActiveCharacteristicUuid(printer.connectedCharacteristicUuid);
      setAvailableCharacteristics(printer.availableCharacteristics);
    } catch (err: any) {
      alert("Failed to switch service: " + err.message);
    }
  };

  const handleSwitchCharacteristic = async (charUuid: string) => {
    if (!printer) return;
    try {
      await printer.setCharacteristicByUuid(charUuid);
      setActiveCharacteristicUuid(printer.connectedCharacteristicUuid);
    } catch (err: any) {
      alert("Failed to switch characteristic: " + err.message);
    }
  };

  // --- Secure Authentication State ---
  // Seed the default login the first time the app runs (can be changed later in Security settings).
  if (!localStorage.getItem('tinyprint_username') || !localStorage.getItem('tinyprint_password')) {
    localStorage.setItem('tinyprint_username', 'birendrad');
    localStorage.setItem('tinyprint_password', 'Birendra#123');
  }
  const [isSecurityEnabled, setIsSecurityEnabled] = useState<boolean>(() => {
    const hasCredentials = !!localStorage.getItem('tinyprint_username') && !!localStorage.getItem('tinyprint_password');
    return hasCredentials && localStorage.getItem('tinyprint_security_enabled') !== 'false';
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    const sessionAuth = sessionStorage.getItem('tinyprint_authenticated') === 'true';
    const hasCredentials = !!localStorage.getItem('tinyprint_username') && !!localStorage.getItem('tinyprint_password');
    const isSecEnabled = hasCredentials && localStorage.getItem('tinyprint_security_enabled') !== 'false';
    return !isSecEnabled || sessionAuth;
  });
  const [loginIdInput, setLoginIdInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>('');
  const [showChangeCredentialsModal, setShowChangeCredentialsModal] = useState<boolean>(false);
  const [newLoginId, setNewLoginId] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState<string>('');
  const [credentialsChangeSuccess, setCredentialsChangeSuccess] = useState<string>('');
  const [credentialsChangeError, setCredentialsChangeError] = useState<string>('');

  // --- Secure Authentication Actions ---
  const handleLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const correctUser = localStorage.getItem('tinyprint_username');
    const correctPass = localStorage.getItem('tinyprint_password');

    if (!correctUser || !correctPass) {
      setLoginError('No login credentials are configured. Open Security settings to create them.');
      return;
    }

    if (loginIdInput.trim() === correctUser && passwordInput === correctPass) {
      setIsAuthenticated(true);
      sessionStorage.setItem('tinyprint_authenticated', 'true');
      setLoginIdInput('');
      setPasswordInput('');
      setLoginError('');
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 }
      });
    } else {
      setLoginError('Invalid Login ID or Password.');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    sessionStorage.removeItem('tinyprint_authenticated');
    biometricAutoTried.current = true; // after a manual logout, wait for the person to tap the fingerprint button
  };

  // --- Fingerprint (biometric) unlock ---
  const [biometricEnabled, setBiometricEnabled] = useState<boolean>(() => localStorage.getItem('tinyprint_biometric_enabled') === 'true');
  const [biometricAvailable, setBiometricAvailable] = useState<boolean>(false);
  const biometricAutoTried = useRef<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!Capacitor.isNativePlatform()) return;
      try {
        const info = await BiometricAuth.checkBiometry();
        if (!cancelled) setBiometricAvailable(!!info.isAvailable);
      } catch { /* no biometric hardware / plugin */ }
    })();
    return () => { cancelled = true; };
  }, []);

  const askFingerprint = async (): Promise<boolean> => {
    try {
      await BiometricAuth.authenticate({
        reason: 'Unlock Dangi Print',
        cancelTitle: 'Use password',
        allowDeviceCredential: true,
        androidTitle: 'Dangi Print',
        androidSubtitle: 'Touch the fingerprint sensor to unlock',
      });
      return true;
    } catch {
      return false;
    }
  };

  const handleFingerprintLogin = async () => {
    setLoginError('');
    const ok = await askFingerprint();
    if (ok) {
      setIsAuthenticated(true);
      sessionStorage.setItem('tinyprint_authenticated', 'true');
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
    } else {
      setLoginError('Fingerprint not verified. Try again or use your password.');
    }
  };

  const handleToggleBiometric = async (enable: boolean) => {
    if (enable) {
      // Prove the fingerprint works on this phone before turning it on.
      const ok = await askFingerprint();
      if (!ok) return;
    }
    localStorage.setItem('tinyprint_biometric_enabled', String(enable));
    setBiometricEnabled(enable);
  };

  // Ask for the fingerprint automatically once when the lock screen opens.
  useEffect(() => {
    if (isSecurityEnabled && !isAuthenticated && biometricEnabled && biometricAvailable && !biometricAutoTried.current) {
      biometricAutoTried.current = true;
      handleFingerprintLogin();
    }
  }, [isSecurityEnabled, isAuthenticated, biometricEnabled, biometricAvailable]);

  const handleSaveCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    setCredentialsChangeError('');
    setCredentialsChangeSuccess('');

    if (!newLoginId.trim()) {
      setCredentialsChangeError('Login ID cannot be empty');
      return;
    }
    if (!newPassword) {
      setCredentialsChangeError('Password cannot be empty');
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setCredentialsChangeError('Passwords do not match');
      return;
    }

    localStorage.setItem('tinyprint_username', newLoginId.trim());
    localStorage.setItem('tinyprint_password', newPassword);
    setCredentialsChangeSuccess('Credentials updated successfully!');
    
    setNewLoginId('');
    setNewPassword('');
    setNewPasswordConfirm('');

    setTimeout(() => {
      setShowChangeCredentialsModal(false);
      setCredentialsChangeSuccess('');
    }, 1500);
  };

  const handleToggleSecurity = (enabled: boolean) => {
    localStorage.setItem('tinyprint_security_enabled', String(enabled));
    setIsSecurityEnabled(enabled);
    if (!enabled) {
      setIsAuthenticated(true);
    } else {
      const sessionAuth = sessionStorage.getItem('tinyprint_authenticated') === 'true';
      setIsAuthenticated(sessionAuth);
    }
  };

  // --- Print & Receipt History States & Handlers ---
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const stored = localStorage.getItem('tinyprint_history');
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  });
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<HistoryItem | null>(null);
  const [showQuickReprintModal, setShowQuickReprintModal] = useState<boolean>(false);
  const [quickDate, setQuickDate] = useState<string>('');
  const [quickTime, setQuickTime] = useState<string>('');
  const [quickAmount, setQuickAmount] = useState<string>('');
  const [quickCustomerName, setQuickCustomerName] = useState<string>('');
  const [quickBillNo, setQuickBillNo] = useState<string>('');

  // History is shown per bill type (Petrol / Restaurant / Super Mart) following the active tab.
  const historyTypeLabel = activeTab === 'PETROL' ? 'Petrol' : activeTab === 'RESTAURANT' ? 'Restaurant' : 'Super Mart';
  const typeHistory = history.filter(h => h.receiptData.type === activeTab);

  const saveToHistory = (customData?: ReceiptData) => {
    const dataToSave = customData || data;
    const newItem: HistoryItem = {
      id: 'HIST-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      savedAt: new Date().toISOString(),
      receiptData: JSON.parse(JSON.stringify(dataToSave))
    };
    setHistory(prev => {
      const updated = [newItem, ...prev];
      localStorage.setItem('tinyprint_history', JSON.stringify(updated));
      return updated;
    });
  };

  const deleteHistoryItem = (id: string) => {
    setHistory(prev => {
      const updated = prev.filter(item => item.id !== id);
      localStorage.setItem('tinyprint_history', JSON.stringify(updated));
      return updated;
    });
  };

  const loadHistoryItemToEditor = (item: HistoryItem) => {
    setData(JSON.parse(JSON.stringify(item.receiptData)));
    handleTabChange(item.receiptData.type);
    confetti({
      particleCount: 30,
      spread: 50,
      origin: { y: 0.8 }
    });
  };

  const openQuickReprint = (item: HistoryItem) => {
    setSelectedHistoryItem(item);
    setQuickDate(item.receiptData.date);
    setQuickTime(item.receiptData.time);
    
    // Determine initial amount
    let initialAmt = '0';
    if (item.receiptData.type === 'PETROL') {
      initialAmt = String(item.receiptData.petrolDetails?.amount || 0);
    } else {
      initialAmt = String(item.receiptData.total || 0);
    }
    setQuickAmount(initialAmt);
    setQuickCustomerName(item.receiptData.petrolDetails?.customerName || '');
    // Petrol bills show the Receipt No as their bill number; Mart/Restaurant use billNumber.
    setQuickBillNo(item.receiptData.type === 'PETROL'
      ? (item.receiptData.petrolDetails?.receiptNo || item.receiptData.billNumber || '')
      : (item.receiptData.billNumber || ''));
    setShowQuickReprintModal(true);
  };

  // --- PDF Bill Export States & Handlers ---
  const [pdfExportFormat, setPdfExportFormat] = useState<'58MM' | '80MM' | 'A4'>('58MM');
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  const getPetrolLogoHtmlForPdf = (p?: ReceiptData['petrolDetails']): string => {
    const company = p?.company || 'JIO_BP';
    // An uploaded logo always wins. This keeps the NEW_HP format editable just
    // like the old format instead of locking it to the selected company logo.
    if (p?.customLogoUrl) {
      return `<div style="display:flex;justify-content:center;align-items:center;width:100%;height:150px;margin:4px 0 8px 0;overflow:hidden;">
        <img src="${p.customLogoUrl}" style="display:block;max-width:190px;max-height:140px;width:auto;height:auto;object-fit:contain;" />
      </div>`;
    }
    if (company === 'CUSTOM') return '';

    const logoSrcByCompany: Record<Exclude<PetrolCompany, 'CUSTOM'>, string> = {
      JIO_BP: '/logos/jio-bp.svg',
      HP: '/logos/hp.svg',
      BHARAT_PETROLEUM: '/logos/bharat-petroleum.png',
      INDIAN_OIL: '/logos/indian-oil.png',
      NAYARA: '/logos/nayara.png',
      ESSAR: '/logos/essar.png',
    };
    const src = logoSrcByCompany[company as Exclude<PetrolCompany, 'CUSTOM'>] || logoSrcByCompany.JIO_BP;

    return `<div style="display: flex; justify-content: center; align-items: center; width: 100%; margin: 4px 0 8px 0;">
      <img src="${src}" style="max-width: 190px; max-height: 140px; object-fit: contain;" />
    </div>`;
  };

  const getRestaurantLogoHtmlForPdf = (rData: ReceiptData): string => {
    if (rData.type !== 'RESTAURANT' || rData.restaurantLogo === 'NONE') return '';

    const badge = (innerHtml: string) => `
      <div style="display:flex; justify-content:center; align-items:center; width:100%; height:84px; margin-bottom:8px;">
        <div style="width:80px; height:80px; min-width:80px; min-height:80px; box-sizing:border-box; border:3px solid #000; border-radius:9999px; display:flex; align-items:center; justify-content:center; overflow:hidden; line-height:0;">
          ${innerHtml}
        </div>
      </div>
    `;

    if (rData.restaurantLogo === 'CUSTOM') {
      if (rData.restaurantCustomLogoUrl) {
        // Custom logo: shown as the plain picture (no circle), as wide as the paper allows.
        return `<div style="display:flex;justify-content:center;align-items:center;width:100%;margin:0 0 8px 0;line-height:0;">
          <img src="${rData.restaurantCustomLogoUrl}" style="display:block;max-width:100%;max-height:130px;width:auto;height:auto;object-fit:contain;" />
        </div>`;
      }
      rData = { ...rData, restaurantLogo: 'UTENSILS' };
    }

    // Real icons (same shapes as the on-screen picker), drawn as SVG images so they print as pictures, not words.
    const iconPaths: Record<string, string> = {
      UTENSILS: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
      COFFEE: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
      PIZZA: '<path d="m12 14-1 1"/><path d="m13.75 18.25-1.25 1.42"/><path d="M17.775 5.654a15.68 15.68 0 0 0-12.121 12.12"/><path d="M18.8 9.3a1 1 0 0 0 2.1 7.7"/><path d="M21.964 20.732a1 1 0 0 1-1.232 1.232l-18-5a1 1 0 0 1-.695-1.232A19.68 19.68 0 0 1 15.732 2.037a1 1 0 0 1 1.232.695z"/>',
      FLAME: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
      BAR: '<path d="M8 22h8"/><path d="M7 10h10"/><path d="M12 15v7"/><path d="M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5z"/>',
    };
    const key = (rData.restaurantLogo || 'UTENSILS') as string;
    const paths = iconPaths[key] || iconPaths.UTENSILS;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
    const dataUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return badge(`<img src="${dataUri}" width="54" height="54" style="display:block;width:54px;height:54px;" />`);
  };

  const renderReceiptHtmlForExport = (rData: ReceiptData): string => {
    // One shared look for every bill: Courier-style monospace, ~16px, regular weight,
    // left aligned, tight line spacing (same as the HP station slip).
    // Font Size / Font Style controls. Medium + Bold is the original look.
    const fsKey = rData.fontSize || 'medium';
    const FSCALE = fsKey === 'small' ? 0.8125 : fsKey === 'large' ? 1.125 : 1;
    const S = (n: number) => Math.max(8, Math.round(n * FSCALE));
    const styleKey = rData.fontStyle || 'bold';
    const FW = rData.type === 'PETROL' ? 700 : (styleKey === 'normal' ? 400 : 700);
    const LSP = styleKey === 'condensed' ? -1 : 0;
    // characters that fit on one 58mm line at a given font size
    const cpl = (size: number) => Math.max(16, Math.floor(272 / (size * 0.6 + LSP)));
    const MONO = `font-family:'Courier New',Courier,'Liberation Mono',monospace;color:#000;letter-spacing:${LSP}px;`;
    const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const preBlock = (lines: string[], size = S(16), lh = 1.2) =>
      `<pre style="${MONO}font-size:${size}px;font-weight:${FW};line-height:${lh};margin:0;padding:0 0 0 2px;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;">${lines.map(esc).join('\n')}</pre>`;
    const defaultThanks = rData.type === 'MART' ? 'Thank You For Shopping!' : 'Thank You! Visit Again';
    const defaultSlogan = rData.type === 'PETROL' ? 'SAVE FUEL, SAVE MONEY, SAVE THE PLANET.' : rData.type === 'RESTAURANT' ? 'Enjoy your meal!' : 'Have a nice day';
    const thankLines: string[] = rData.showThankYou === false ? [] : [(rData.thankYou || '').trim() || defaultThanks];
    const sloganLines: string[] = rData.showSlogan === false ? [] : [(rData.slogan || '').trim() || defaultSlogan];
    // Footer: thank-you line at 14px, slogan line at 12px (fits ~40 chars, so the long petrol slogan stays on one line).
    const footerHtml = () => {
      const t = thankLines.map(l => `<div style="text-align:center;font-size:${S(14)}px;font-weight:${FW};line-height:1.25;overflow-wrap:anywhere;">${esc(l)}</div>`).join('');
      const g = sloganLines.map(l => `<div style="text-align:center;font-size:${S(12)}px;font-weight:${FW};line-height:1.25;margin-top:3px;overflow-wrap:anywhere;">${esc(l)}</div>`).join('');
      return (t || g) ? `<div style="margin-top:10px;">${t}${g}</div>` : '';
    };
    const field = (label: string, value: unknown, width = 7) => `${label.padEnd(width, ' ')}:${value ?? ''}`;

    if (rData.type === 'PETROL') {
      const p = rData.petrolDetails;
      const head: string[] = [(rData.companyName || '').toUpperCase()];
      (rData.address || '').split(/\r?\n/).forEach(l => { if (l.trim()) head.push(l.trim()); });
      if (p?.telNo && p?.format === 'NEW_HP') head.push(`MB-${p.telNo}`);
      if (p?.format !== 'NEW_HP') {
        // OLD format: label on the left, value pushed to the right edge (like the app preview).
        const W = cpl(S(14));
        const rl = (l: string, r: string) =>
          l.length + r.length + 1 <= W ? l + ' '.repeat(W - l.length - r.length) + r : l + '\n' + r.padStart(W, ' ');
        const rule = '-'.repeat(W);
        const g1 = [
          rl('TEL NO:', p?.telNo || ''), rl('RECEIPT NO:', p?.receiptNo || ''), rl('FCC ID:', p?.fccId || 'N/A'),
          rl('FIP NO:', p?.fipNo || 'N/A'), rl('NOZZLE NO:', p?.nozzleNo || 'N/A'),
        ];
        const g2 = [
          rl('PRODUCT:', p?.product || ''), rl('RATE/LTR:', (p?.ratePerLtr || 0).toFixed(2)),
          rl('AMOUNT:', `₹${(p?.amount || 0).toFixed(2)}`), rl('VOLUME(LTR):', `${(p?.volumeLtr || 0).toFixed(2)} lt`),
        ];
        const g3 = [rl('VEH TYPE:', p?.vehType || ''), rl('VEH NO:', p?.vehicleNumber || ''), rl('CUSTOMER:', p?.customerName || '')];
        const g4 = [
          rl('DATE:', `${rData.date || ''} ${rData.time || ''}`.trim()), rl('MODE:', rData.paymentMode || ''),
          rl('VAT NO:', p?.vatNo || 'N/A'), rl('ATTENDANT:', p?.attendantId || ''),
        ];
        const oldPre = (lines: string[]) =>
          `<pre style="${MONO}font-size:${S(14)}px;font-weight:${FW};line-height:1.55;margin:0;padding:0 0 0 2px;white-space:pre-wrap;">${lines.map(esc).join('\n')}</pre>`;
        const ctr = (t: string, size: number, mb = 6) =>
          `<div style="text-align:center;font-size:${size}px;font-weight:${FW};line-height:1.25;margin:0 0 ${mb}px 0;text-transform:uppercase;">${esc(t)}</div>`;
        return `
          <div style="width:100%;box-sizing:border-box;background:#fff;${MONO}">
            ${getPetrolLogoHtmlForPdf(p)}
            ${ctr('WELCOME', S(16), 6)}
            ${ctr(rData.companyName || '', S(15), 4)}
            <div style="text-align:center;font-size:${S(14)}px;font-weight:${FW};line-height:1.25;margin:0 0 6px 0;">${esc(rData.address || '')}</div>
            ${oldPre([rule, ...g1, rule, ...g2, rule, ...g3, rule, ...g4, rule])}
            ${footerHtml()}
          </div>`;
      }
      let body: string[];
      if (p?.format === 'NEW_HP') {
        body = [
          field('Bill No', p.receiptNo || rData.billNumber || ''),
          field('Trns.ID', p.transactionId || ''),
          field('Atnd.ID', p.attendantId || ''),
          field('Receipt', 'Physical Receipt'),
          field('Vehi.No', p.vehicleNumber || 'NotEntered'),
          field('Mob.No', 'NotEntered'),
          field('Date', rData.date || ''),
          field('Time', rData.time || ''),
          field('FP. ID', p.fipNo || ''),
          field('Nozl No', p.nozzleNo || ''),
          field('Fuel', (p.product || 'Petrol').toUpperCase()),
          field('Density', `${(p.density ?? 745.3).toFixed(1)}kg/m3`),
          field('Preset', p.preset || 'NON PRESET'),
          field('Rate', `Rs.${(p.ratePerLtr || 0).toFixed(2)}`),
          field('Sale', `Rs.${(p.amount || 0).toFixed(2)}`),
          field('Volume', `${(p.volumeLtr || 0).toFixed(2)}L`),
        ];
      } else {
        const w = 11;
        body = [
          field('TEL NO', p?.telNo || '', w),
          field('RECEIPT NO', p?.receiptNo || '', w),
          field('FCC ID', p?.fccId || 'N/A', w),
          field('FIP NO', p?.fipNo || 'N/A', w),
          field('NOZZLE NO', p?.nozzleNo || 'N/A', w),
          '',
          field('PRODUCT', p?.product || '', w),
          field('RATE/LTR', (p?.ratePerLtr || 0).toFixed(2), w),
          field('AMOUNT', `Rs.${(p?.amount || 0).toFixed(2)}`, w),
          field('VOLUME(LTR)', `${(p?.volumeLtr || 0).toFixed(2)} lt`, w),
          '',
          field('VEH TYPE', p?.vehType || '', w),
          field('VEH NO', p?.vehicleNumber || '', w),
          field('CUSTOMER', p?.customerName || '', w),
          '',
          field('DATE', `${rData.date || ''} ${rData.time || ''}`, w),
          field('MODE', rData.paymentMode || '', w),
          field('VAT NO', p?.vatNo || 'N/A', w),
          field('ATTENDANT', p?.attendantId || '', w),
        ];
      }
      return `
        <div style="width:100%;box-sizing:border-box;background:#fff;${MONO}">
          ${getPetrolLogoHtmlForPdf(p)}
          ${preBlock(head)}
          ${preBlock([''])}
          ${preBlock(body)}
          ${footerHtml()}
        </div>`;
    }

    // Restaurant and Super Market share the font and full width, but look different:
    //   RESTAURANT = boxed bill, "=" rules, two-line items, "ORDER DETAILS", meal footer
    //   SUPER MART = plain "TAX INVOICE", "-" rules, one-line item table, item/qty count
    const W = cpl(S(16));
    const money = (n: number) => (n || 0).toFixed(2);
    const rowLR = (l: string, r: string) => l + ' '.repeat(Math.max(1, W - l.length - r.length)) + r;
    const wrap = (t: string, n: number) => { const out: string[] = []; for (let k = 0; k < t.length; k += n) out.push(t.slice(k, k + n)); return out.length ? out : ['']; };
    const items = rData.items || [];
    const isRest = rData.type === 'RESTAURANT';
    const taxLine = (rData.taxAmount || 0) > 0
      ? [rowLR(`${rData.taxLabel || 'TAX'}${rData.taxRate ? ` (${rData.taxRate}%)` : ''}`, `Rs.${money(rData.taxAmount)}`)]
      : [];
    const meta = [
      ...((`DATE:${rData.date || ''}`.length + `TIME:${rData.time || ''}`.length + 1 <= W)
        ? [rowLR(`DATE:${rData.date || ''}`, `TIME:${rData.time || ''}`)]
        : [`DATE:${rData.date || ''}`, `TIME:${rData.time || ''}`]),
      `BILL NO:${rData.billNumber || ''}`,
      ...(rData.showGst !== false ? [`GSTIN:${rData.gstNumber || 'N/A'}`] : []),
      `MODE:${rData.paymentMode || ''}`,
    ];
    const showPh = rData.showPhone !== false && !!(rData.phone || '').trim();
    const nameBlock = `
        <div style="text-align:center;font-size:${S(18)}px;line-height:1.2;text-transform:uppercase;font-weight:${FW};">${esc(rData.companyName || 'STORE')}</div>
        <div style="text-align:center;font-size:${S(15)}px;font-weight:${FW};line-height:1.25;margin-bottom:${showPh ? 2 : 6}px;">${esc(rData.address || '')}</div>
        ${showPh ? `<div style="text-align:center;font-size:${S(15)}px;font-weight:${FW};line-height:1.25;margin-bottom:6px;">PH: ${esc(rData.phone)}</div>` : ''}`;
    const bigTotal = (label: string) => {
      const v = `Rs.${money(rData.total || 0)}`;
      const line = label + ' '.repeat(Math.max(1, cpl(S(18)) - label.length - v.length)) + v;
      return `<pre style="${MONO}font-size:${S(18)}px;font-weight:${FW};line-height:1.3;margin:0 10px 0 0;padding:0 0 0 2px;white-space:pre;">${esc(line)}</pre>`;
    };

    if (isRest) {
      const eq = '='.repeat(W);
      const itemLines: string[] = [];
      items.forEach((item, i) => {
        wrap(`${String(i + 1).padStart(2, ' ')} ${item.name || 'Unnamed Item'}`, W).forEach(l => itemLines.push(l));
        itemLines.push(rowLR(`   ${item.quantity} x ${money(item.rate)}`, money(item.total)));
      });
      return `
        <div style="width:100%;box-sizing:border-box;background:#fff;padding:2px 0;${MONO}">
          ${getRestaurantLogoHtmlForPdf(rData)}
          ${nameBlock}
          <div style="text-align:center;font-size:${S(13)}px;font-weight:${FW};letter-spacing:1px;margin-bottom:4px;">* DINING - ORDER RECEIPT *</div>
          ${preBlock([eq, ...meta, eq, 'ORDER DETAILS', eq, ...itemLines, eq, rowLR('SUBTOTAL', `Rs.${money(rData.subtotal || 0)}`), ...taxLine], S(16), 1.35)}
          ${bigTotal('TOTAL')}
          ${preBlock([eq])}
          ${footerHtml()}
        </div>`;
    }

    const dash = '-'.repeat(W);
    const NAME = Math.max(6, W - 19);
    const cols = (n: string, q: string, r: string, a: string) => `${n.padEnd(NAME)} ${q.padStart(3)} ${r.padStart(6)} ${a.padStart(7)}`;
    const tableLines: string[] = [cols('ITEM', 'QTY', 'RATE', 'AMT'), dash];
    let totalQty = 0;
    items.forEach(item => {
      totalQty += Number(item.quantity) || 0;
      const nm = item.name || 'Unnamed Item';
      if (nm.length <= NAME) {
        tableLines.push(cols(nm, String(item.quantity), money(item.rate), money(item.total)));
      } else {
        wrap(nm, W).forEach(l => tableLines.push(l));
        tableLines.push(cols('', String(item.quantity), money(item.rate), money(item.total)));
      }
    });
    return `
      <div style="width:100%;box-sizing:border-box;background:#fff;${MONO}">
        ${nameBlock}
        ${preBlock([dash, ...meta, dash, ...tableLines, dash, rowLR(`Items: ${items.length}`, `Qty: ${totalQty}`), rowLR('SUBTOTAL', `Rs.${money(rData.subtotal || 0)}`), ...taxLine], S(16), 1.35)}
        ${bigTotal('TOTAL')}
        ${preBlock([dash])}
        ${footerHtml()}
      </div>`;
  };

  // Receipt DOM is 288px wide; the Cat printer head is 384 dots wide. Capturing at
  // exactly 384/288 means the bitmap needs NO resampling before printing, which
  // is what used to turn the text into faint grey speckle.
  const PRINT_SCALE = 384 / 288;

  const captureReceiptCanvas = async (rData: ReceiptData, scale = 2, forPrint = false): Promise<HTMLCanvasElement> => {
    const tempDiv = document.createElement('div');
    tempDiv.style.position = 'fixed';
    tempDiv.style.top = '-10000px';
    tempDiv.style.left = '-10000px';
    tempDiv.style.width = '288px';
    tempDiv.style.padding = '8px 2px';
    tempDiv.style.backgroundColor = '#ffffff';
    tempDiv.style.color = '#111827';
    tempDiv.style.boxSizing = 'border-box';
    tempDiv.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
    tempDiv.innerHTML = renderReceiptHtmlForExport(rData);
    if (forPrint) {
      // Thermal paper only has black or white: force every grey text/border
      // colour to pure black so nothing gets lost when converting to 1-bit.
      const st = document.createElement('style');
      st.textContent = '*{color:#000 !important;border-color:#000 !important;}';
      tempDiv.prepend(st);
      tempDiv.style.color = '#000000';
    }
    document.body.appendChild(tempDiv);
    try {
      await new Promise(resolve => setTimeout(resolve, 60));
      await waitForImagesToLoad(tempDiv);
      const out = await html2canvas(tempDiv, {
        scale,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
      });
      if (forPrint) {
        // Logos are colour pictures: convert each one to crisp black/white (Otsu cutoff).
        try {
          const ctx = out.getContext('2d');
          const base = tempDiv.getBoundingClientRect();
          tempDiv.querySelectorAll('img').forEach((img) => {
            const r = img.getBoundingClientRect();
            const x0 = Math.max(0, Math.floor((r.left - base.left) * scale));
            const y0 = Math.max(0, Math.floor((r.top - base.top) * scale));
            const w = Math.min(out.width - x0, Math.ceil(r.width * scale));
            const h = Math.min(out.height - y0, Math.ceil(r.height * scale));
            if (!ctx || w <= 0 || h <= 0) return;
            const id = ctx.getImageData(x0, y0, w, h);
            const d = id.data;
            // Otsu: pick the best black/white cutoff for THIS logo, so shapes and letters
            // stay sharp and solid (no dot pattern) whatever the logo's colours are.
            const hist = new Array(256).fill(0);
            for (let i = 0; i < d.length; i += 4) hist[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++;
            const total = w * h; let sumAll = 0; for (let k = 0; k < 256; k++) sumAll += k * hist[k];
            let wB = 0, sumB = 0, best = -1, cut = 160;
            for (let k = 0; k < 256; k++) {
              wB += hist[k]; if (!wB) continue;
              const wF = total - wB; if (!wF) break;
              sumB += k * hist[k];
              const mB = sumB / wB, mF = (sumAll - sumB) / wF;
              const between = wB * wF * (mB - mF) * (mB - mF);
              if (between > best) { best = between; cut = k; }
            }
            for (let i = 0; i < d.length; i += 4) {
              const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
              const v = g <= cut ? 0 : 255;
              d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
            }
            ctx.putImageData(id, x0, y0);
          });
        } catch (e) { /* if the canvas is tainted, fall back to plain threshold */ }
      }
      return out;
    } finally {
      if (document.body.contains(tempDiv)) document.body.removeChild(tempDiv);
    }
  };

  const handleExportPdf = async (customData?: ReceiptData) => {
    const targetData = customData || data;
    setIsExportingPdf(true);

    try {
      const canvas = await captureReceiptCanvas(targetData, 3);
      const imgData = canvas.toDataURL('image/png');
      const sanitizedCompName = (targetData.companyName || 'Bill').replace(/[^a-zA-Z0-9]/g, '_');
      const sanitizedBillNo = (targetData.billNumber || targetData.petrolDetails?.receiptNo || 'Receipt').replace(/[^a-zA-Z0-9]/g, '_');
      const fileName = `${sanitizedCompName}_${sanitizedBillNo}_${targetData.date || 'Export'}.pdf`;

      let pdf: jsPDF;
      if (pdfExportFormat === 'A4') {
        pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const targetWidth = 110;
        const targetHeight = (canvas.height * targetWidth) / canvas.width;
        const xPos = (210 - targetWidth) / 2;
        const yPos = 20;
        pdf.setDrawColor(220, 225, 230);
        pdf.setFillColor(250, 252, 255);
        pdf.roundedRect(xPos - 5, yPos - 5, targetWidth + 10, targetHeight + 10, 3, 3, 'FD');
        pdf.addImage(imgData, 'PNG', xPos, yPos, targetWidth, targetHeight);
      } else {
        const pdfWidth = pdfExportFormat === '58MM' ? 58 : 80;
        const minHeight = pdfExportFormat === '58MM' ? 30 : 40;
        const pdfHeight = Math.max((canvas.height * pdfWidth) / canvas.width, minHeight);
        pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [pdfWidth, pdfHeight] });
        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      }

      if (Capacitor.isNativePlatform()) {
        const dataUri = pdf.output('datauristring');
        const base64Index = dataUri.indexOf('base64,');
        const base64Data = base64Index >= 0 ? dataUri.substring(base64Index + 7) : '';
        if (!base64Data) throw new Error('PDF data was empty.');
        const safeFileName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
        const writeResult = await Filesystem.writeFile({ path: safeFileName, data: base64Data, directory: Directory.Cache });
        const canShare = await Share.canShare();
        if (canShare.value) {
          await Share.share({ title: safeFileName, text: 'Bill PDF', url: writeResult.uri, dialogTitle: 'Save or share PDF' });
        } else {
          alert(`PDF created successfully. Saved as ${safeFileName} in app cache.`);
        }
      } else {
        pdf.save(fileName);
      }

      try {
        confetti({ particleCount: 40, spread: 60, origin: { y: 0.8 } });
      } catch { /* ignore */ }
    } catch (err: any) {
      console.error('PDF Export Error:', err);
      alert('Failed to export PDF: ' + (err?.message || String(err)));
    } finally {
      setIsExportingPdf(false);
    }
  };

  const getQuickReprintAdjustedData = (): ReceiptData | null => {
    if (!selectedHistoryItem) return null;
    const adjusted = JSON.parse(JSON.stringify(selectedHistoryItem.receiptData)) as ReceiptData;
    adjusted.date = quickDate;
    adjusted.time = quickTime;
    adjusted.billNumber = quickBillNo;
    if (adjusted.type === 'PETROL' && adjusted.petrolDetails) adjusted.petrolDetails.receiptNo = quickBillNo;

    const targetTotal = parseFloat(quickAmount) || 0;
    if (adjusted.type === 'PETROL') {
      if (adjusted.petrolDetails) {
        adjusted.petrolDetails.amount = targetTotal;
        adjusted.petrolDetails.customerName = quickCustomerName;
        const rate = adjusted.petrolDetails.ratePerLtr || 1;
        adjusted.petrolDetails.volumeLtr = parseFloat((targetTotal / rate).toFixed(3));
      }
    } else {
      const oldTotal = adjusted.total || 1;
      const factor = oldTotal > 0 ? targetTotal / oldTotal : 1;
      
      let subtotalAcc = 0;
      adjusted.items = adjusted.items.map(item => {
        const rate = item.rate * factor;
        const total = item.quantity * rate;
        subtotalAcc += total;
        return {
          ...item,
          rate: parseFloat(rate.toFixed(2)),
          total: parseFloat(total.toFixed(2))
        };
      });
      
      adjusted.subtotal = parseFloat(subtotalAcc.toFixed(2));
      adjusted.taxAmount = 0;
      adjusted.total = adjusted.subtotal;
    }
    return adjusted;
  };

  const handleQuickReprintExportPdf = async () => {
    const adjustedData = getQuickReprintAdjustedData();
    if (!adjustedData) return;
    await handleExportPdf(adjustedData);
    setShowQuickReprintModal(false);
  };

  const handleQuickPrint = async () => {
    if (!selectedHistoryItem) return;
    if (!isPrinterConnected || !printer) {
      alert("Please connect to a Bluetooth printer first.");
      return;
    }

    try {
      // Create a modified copy of the receiptData
      const adjusted = JSON.parse(JSON.stringify(selectedHistoryItem.receiptData)) as ReceiptData;
      adjusted.date = quickDate;
      adjusted.time = quickTime;
      adjusted.billNumber = quickBillNo;
      if (adjusted.type === 'PETROL' && adjusted.petrolDetails) adjusted.petrolDetails.receiptNo = quickBillNo;

      const targetTotal = parseFloat(quickAmount) || 0;
      if (adjusted.type === 'PETROL') {
        if (adjusted.petrolDetails) {
          adjusted.petrolDetails.amount = targetTotal;
          adjusted.petrolDetails.customerName = quickCustomerName;
          const rate = adjusted.petrolDetails.ratePerLtr || 1;
          adjusted.petrolDetails.volumeLtr = parseFloat((targetTotal / rate).toFixed(3));
        }
      } else {
        // Mart / Restaurant proportional scaling
        const oldTotal = adjusted.total || 1;
        const factor = oldTotal > 0 ? targetTotal / oldTotal : 1;
        
        let subtotalAcc = 0;
        adjusted.items = adjusted.items.map(item => {
          const rate = item.rate * factor;
          const total = item.quantity * rate;
          subtotalAcc += total;
          return {
            ...item,
            rate: parseFloat(rate.toFixed(2)),
            total: parseFloat(total.toFixed(2))
          };
        });
        
        adjusted.subtotal = parseFloat(subtotalAcc.toFixed(2));
        adjusted.taxAmount = 0;
        adjusted.total = adjusted.subtotal;
      }

      if (printer.getPrinterType() === 'catprinter') {
        // Capture the same dependency-free inline receipt renderer used by PDF
        // export. This avoids Android WebView/Tailwind CSS rendering issues.
        const canvas = await captureReceiptCanvas(adjusted, PRINT_SCALE, true);
        const bytes = ThermalPrinter.canvasToCatPrinter(canvas, printer.getCatPrinterEnergy());
        await printer.print(bytes);
        setShowQuickReprintModal(false);
        saveToHistory(adjusted);
        return;
      }

      // Send to print!
      const cmds = ThermalPrinter.getCommands();
      const chunks: Uint8Array[] = [];

      chunks.push(cmds.INIT);
      chunks.push(cmds.ALIGN_CENTER);
      chunks.push(cmds.BOLD_ON);

      if (adjusted.type === 'PETROL') {
        const p = adjusted.petrolDetails;
        chunks.push(cmds.BOLD_ON);
        if (p?.format === 'NEW_HP') {
          chunks.push(cmds.ALIGN_CENTER);
          chunks.push(cmds.TEXT_SIZE_NORMAL);
          chunks.push(ThermalPrinter.textToUint8(adjusted.companyName.toUpperCase()));
          chunks.push(ThermalPrinter.textToUint8(`DEALERS:- ${p?.dealerName || 'HPCL'}`));
          chunks.push(ThermalPrinter.textToUint8(adjusted.address));
          chunks.push(cmds.ALIGN_LEFT);
          const newPetrolRow = (label: string, value: string) => ThermalPrinter.textToUint8(`${label.padEnd(9, ' ')}${value}`);
          chunks.push(newPetrolRow('BILL NO:', p.receiptNo || adjusted.billNumber || ''));
          chunks.push(newPetrolRow('Trns. ID:', p.transactionId || ''));
          chunks.push(newPetrolRow('Atnd. ID:', p.attendantId || ''));
          chunks.push(newPetrolRow('Vehi. No:', p.vehicleNumber || ''));
          chunks.push(newPetrolRow('Date:', adjusted.date));
          chunks.push(newPetrolRow('Time:', adjusted.time));
          chunks.push(newPetrolRow('FP. ID:', p.fipNo || ''));
          chunks.push(newPetrolRow('Nozl. No:', p.nozzleNo || ''));
          chunks.push(newPetrolRow('Fuel:', p.product || 'Petrol'));
          chunks.push(newPetrolRow('Density:', `${(p.density ?? 835.7).toFixed(1)} kg/m3`));
          chunks.push(newPetrolRow('Preset:', p.preset || 'NON PRESET'));
          chunks.push(newPetrolRow('Rate:', `Rs.${(p.ratePerLtr || 0).toFixed(2)}`));
          chunks.push(newPetrolRow('Sale:', `Rs.${(p.amount || 0).toFixed(2)}`));
          chunks.push(newPetrolRow('Volume:', `${(p.volumeLtr || 0).toFixed(2)} Lts.`));
        } else {
          chunks.push(cmds.ALIGN_CENTER);
          chunks.push(cmds.TEXT_SIZE_LARGE);
          chunks.push(ThermalPrinter.textToUint8("WELCOME"));
          chunks.push(ThermalPrinter.textToUint8(`${adjusted.companyName.toUpperCase()}`));
          chunks.push(cmds.TEXT_SIZE_NORMAL);
          chunks.push(ThermalPrinter.textToUint8(adjusted.address));
          chunks.push(ThermalPrinter.textToUint8(`TEL NO: ${p?.telNo}`));
          chunks.push(ThermalPrinter.textToUint8(`RECEIPT NO: ${p?.receiptNo}`));
          chunks.push(ThermalPrinter.textToUint8(`FCC ID: ${p?.fccId}`));
          chunks.push(ThermalPrinter.textToUint8(`FIP NO: ${p?.fipNo}`));
          chunks.push(ThermalPrinter.textToUint8(`NOZZLE NO: ${p?.nozzleNo}`));
          chunks.push(cmds.ALIGN_LEFT);
          chunks.push(cmds.BOLD_ON);
          chunks.push(cmds.TEXT_SIZE_LARGE);
          chunks.push(ThermalPrinter.textToUint8(`PRODUCT: ${p?.product}`));
          chunks.push(ThermalPrinter.textToUint8(`RATE/LTR: ${p?.ratePerLtr.toFixed(2)}`));
          chunks.push(ThermalPrinter.textToUint8(`AMOUNT: ${p?.amount.toFixed(2)}`));
          chunks.push(ThermalPrinter.textToUint8(`VOLUME(LTR): ${p?.volumeLtr.toFixed(2)} lt`));
          chunks.push(cmds.TEXT_SIZE_NORMAL);
          chunks.push(ThermalPrinter.textToUint8(` `));
          chunks.push(ThermalPrinter.textToUint8(`VEH TYPE: ${p?.vehType}`));
          chunks.push(ThermalPrinter.textToUint8(`VEH NO: ${p?.vehicleNumber}`));
          chunks.push(ThermalPrinter.textToUint8(`CUSTOMER: ${p?.customerName || ''}`));
          chunks.push(ThermalPrinter.textToUint8(` `));
          chunks.push(ThermalPrinter.textToUint8(`DATE: ${adjusted.date} ${adjusted.time}`));
          chunks.push(ThermalPrinter.textToUint8(`MODE: ${adjusted.paymentMode}`));
          chunks.push(ThermalPrinter.textToUint8(`LST NO: ${p?.lstNo}`));
          chunks.push(ThermalPrinter.textToUint8(`VAT NO: ${p?.vatNo}`));
          chunks.push(ThermalPrinter.textToUint8(`ATTENDANT: ${p?.attendantId}`));
        }
        chunks.push(cmds.BOLD_OFF);
      } else {
        chunks.push(ThermalPrinter.textToUint8(adjusted.companyName.toUpperCase()));
        chunks.push(cmds.BOLD_OFF);
        chunks.push(ThermalPrinter.textToUint8(adjusted.address));
        if (adjusted.showPhone !== false && adjusted.phone?.trim()) chunks.push(ThermalPrinter.textToUint8(`Phone: ${adjusted.phone}`));
        if (adjusted.showGst !== false && adjusted.gstNumber) chunks.push(ThermalPrinter.textToUint8(`GST: ${adjusted.gstNumber}`));
        
        chunks.push(cmds.ALIGN_LEFT);
        chunks.push(ThermalPrinter.textToUint8(`--------------------------------`));
        chunks.push(ThermalPrinter.textToUint8(`Date: ${adjusted.date}   Time: ${adjusted.time}`));
        chunks.push(ThermalPrinter.textToUint8(`Bill No: ${adjusted.billNumber}`));
        chunks.push(ThermalPrinter.textToUint8(`--------------------------------`));
        
        chunks.push(ThermalPrinter.textToUint8(`#  ITEM       QTY  RATE TOTAL`));
        chunks.push(ThermalPrinter.textToUint8(`--------------------------------`));
        
        adjusted.items.forEach((item, index) => {
          const noPart = (index + 1).toString().padStart(2);
          const namePart = item.name.substring(0, 10).padEnd(10);
          const qtyPart = item.quantity.toString().padStart(3);
          const ratePart = item.rate.toString().padStart(5);
          const totalPart = item.total.toString().padStart(6);
          chunks.push(ThermalPrinter.textToUint8(`${noPart} ${namePart} ${qtyPart} ${ratePart} ${totalPart}`));
        });
        
        chunks.push(ThermalPrinter.textToUint8(`--------------------------------`));
        chunks.push(cmds.ALIGN_RIGHT);
        chunks.push(ThermalPrinter.textToUint8(`Subtotal: ${adjusted.subtotal.toFixed(2)}`));
        chunks.push(cmds.BOLD_ON);
        chunks.push(ThermalPrinter.textToUint8(`TOTAL: ${adjusted.total.toFixed(2)}`));
        chunks.push(cmds.BOLD_OFF);
      }
      
      chunks.push(cmds.ALIGN_CENTER);
      chunks.push(cmds.FEED_PAPER);
      
      if (adjusted.type === 'PETROL') {
        chunks.push(ThermalPrinter.textToUint8(`***************`));
        chunks.push(ThermalPrinter.textToUint8(`Thank You! Visit Again`));
        chunks.push(ThermalPrinter.textToUint8(`Save Fuel, Save Money.`));
      } else {
        chunks.push(ThermalPrinter.textToUint8(`Thank You! Visit Again`));
      }
      
      chunks.push(cmds.FEED_PAPER);
      if (bleSendCutCommand) {
        chunks.push(cmds.CUT);
      }

      let totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
      let combined = new Uint8Array(totalLength);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.length;
      }

      await printer.print(combined);
      setShowQuickReprintModal(false);

      // Save this newly modified receipt to history as well
      saveToHistory(adjusted);
    } catch (e) {
      alert("Printing failed: " + e);
    }
  };

  // Handle Tab Change
  const handleTabChange = (type: BillType) => {
    handleTabChangeInternal(type);
    setData(prev => ({
      ...prev,
      type,
      companyName: type === 'MART' ? 'EXPRESS MART' : type === 'RESTAURANT' ? 'DINE DELIGHT' : 'Jio-bp',
      address: COMMON_ADDRESSES[type]
    }));
  };

  // --- Saved shop profiles (shop name, address, phone, GST, logo, font...) ---
  interface ShopProfile {
    id: string;
    profileName: string;
    type: BillType;
    fields: Partial<ReceiptData>;
  }
  const PROFILES_KEY = 'dangi_shop_profiles';
  const [shopProfiles, setShopProfiles] = useState<ShopProfile[]>(() => {
    try { return JSON.parse(localStorage.getItem(PROFILES_KEY) || '[]'); } catch { return []; }
  });
  const [profileNameInput, setProfileNameInput] = useState('');
  const [showProfileSave, setShowProfileSave] = useState(false);

  const persistProfiles = (list: ShopProfile[]) => {
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(list));
      setShopProfiles(list);
    } catch {
      alert('Could not save the profile (phone storage is full). Try a smaller logo image.');
    }
  };

  const saveShopProfile = () => {
    const name = (profileNameInput || data.companyName || '').trim();
    if (!name) return;
    const fields: Partial<ReceiptData> = {
      companyName: data.companyName, address: data.address, phone: data.phone, showPhone: data.showPhone,
      gstNumber: data.gstNumber, showGst: data.showGst, taxLabel: data.taxLabel, taxRate: data.taxRate,
      restaurantLogo: data.restaurantLogo, restaurantCustomLogoUrl: data.restaurantCustomLogoUrl,
      fontSize: data.fontSize, fontStyle: data.fontStyle,
      showThankYou: data.showThankYou, thankYou: data.thankYou, showSlogan: data.showSlogan, slogan: data.slogan,
    };
    if (data.type === 'PETROL' && data.petrolDetails) {
      const pd = data.petrolDetails;
      fields.petrolDetails = { ...pd, receiptNo: '', transactionId: '', vehicleNumber: '', customerName: '' } as any;
    }
    const existing = shopProfiles.find(pr => pr.type === data.type && pr.profileName.toLowerCase() === name.toLowerCase());
    const entry: ShopProfile = { id: existing?.id || Math.random().toString(36).slice(2, 10), profileName: name, type: data.type, fields };
    persistProfiles(existing ? shopProfiles.map(pr => pr.id === existing.id ? entry : pr) : [...shopProfiles, entry]);
    setProfileNameInput('');
    setShowProfileSave(false);
  };

  const applyShopProfile = (pr: ShopProfile) => {
    handleTabChangeInternal(pr.type);
    setData(prev => {
      const next: ReceiptData = { ...prev, ...pr.fields, type: pr.type };
      if (pr.type === 'PETROL' && pr.fields.petrolDetails && prev.petrolDetails) {
        // keep today's receipt-specific numbers, take the shop settings from the profile
        next.petrolDetails = { ...prev.petrolDetails, ...pr.fields.petrolDetails, receiptNo: prev.petrolDetails.receiptNo, transactionId: prev.petrolDetails.transactionId, vehicleNumber: prev.petrolDetails.vehicleNumber, customerName: prev.petrolDetails.customerName } as any;
      } else {
        next.petrolDetails = prev.petrolDetails;
      }
      return next;
    });
  };

  const deleteShopProfile = (id: string) => {
    persistProfiles(shopProfiles.filter(pr => pr.id !== id));
  };

  // Recalculates subtotal/taxAmount/total from the current items list and
  // tax rate. Must be called any time items are added, edited, or removed —
  // otherwise the displayed Grand Total silently goes stale.
  const recalcTotals = (items: ReceiptItem[], taxRate: number) => {
    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    const taxAmount = subtotal * (taxRate / 100);
    const total = subtotal + taxAmount;
    return {
      subtotal: parseFloat(subtotal.toFixed(2)),
      taxAmount: parseFloat(taxAmount.toFixed(2)),
      total: parseFloat(total.toFixed(2)),
    };
  };

  const addItem = () => {
    const newItem: ReceiptItem = {
      id: Math.random().toString(36).substr(2, 9),
      name: '',
      quantity: 1,
      rate: 0,
      total: 0
    };
    setData(prev => {
      const items = [...prev.items, newItem];
      return { ...prev, items, ...recalcTotals(items, prev.taxRate) };
    });
  };

  const updateItem = (id: string, field: keyof ReceiptItem, value: any) => {
    setData(prev => {
      const items = prev.items.map(item => {
        if (item.id === id) {
          const updatedItem = { ...item, [field]: value };
          if (field === 'quantity' || field === 'rate') {
            updatedItem.total = updatedItem.quantity * updatedItem.rate;
          }
          return updatedItem;
        }
        return item;
      });
      return { ...prev, items, ...recalcTotals(items, prev.taxRate) };
    });
  };

  const removeItem = (id: string) => {
    setData(prev => {
      const items = prev.items.filter(item => item.id !== id);
      return { ...prev, items, ...recalcTotals(items, prev.taxRate) };
    });
  };

  const connectPrinter = async () => {
    setBluetoothConnectionError('');
    try {
      const newPrinter = new ThermalPrinter();
      newPrinter.setCatPrinterEnergy(catEnergy);
      newPrinter.chunkSize = bleChunkSize;
      newPrinter.delayMs = bleDelayMs;
      newPrinter.forceWriteWithResponse = bleForceWriteWithResponse;
      newPrinter.useCrLf = bleUseCrLf;
      newPrinter.sendCutCommand = bleSendCutCommand;
      newPrinter.onDisconnected = () => {
        setIsPrinterConnected(false);
        setPrinter(null);
        setBluetoothConnectionError('Printer disconnected. Press Search Printer to reconnect.');
      };

      const success = await newPrinter.connect(
        customServiceUuid ? customServiceUuid.trim() : undefined,
        customCharacteristicUuid ? customCharacteristicUuid.trim() : undefined
      );
      if (success) {
        setPrinter(newPrinter);
        setIsPrinterConnected(true);
        setBluetoothConnectionError('');
        const detectedProtocol = newPrinter.getPrinterType() === 'catprinter' ? 'cat-printer' : 'esc-pos';
        setPrinterProtocol(detectedProtocol);
        localStorage.setItem('dangi_printer_protocol', detectedProtocol);
        
        setActiveServiceUuid(newPrinter.connectedServiceUuid);
        setActiveCharacteristicUuid(newPrinter.connectedCharacteristicUuid);
        setAvailableServices(newPrinter.availableServices);
        setAvailableCharacteristics(newPrinter.availableCharacteristics);

        localStorage.setItem('dangi_custom_service_uuid', customServiceUuid);
        localStorage.setItem('dangi_custom_characteristic_uuid', customCharacteristicUuid);
        localStorage.setItem('dangi_ble_chunk_size', String(bleChunkSize));
        localStorage.setItem('dangi_ble_delay_ms', String(bleDelayMs));
        localStorage.setItem('dangi_ble_force_write', String(bleForceWriteWithResponse));
        localStorage.setItem('dangi_ble_use_crlf', String(bleUseCrLf));
        localStorage.setItem('dangi_ble_send_cut', String(bleSendCutCommand));

        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      } else {
        setIsPrinterConnected(false);
        setPrinter(null);
        setBluetoothConnectionError(
          newPrinter.lastError ||
          'Printer not found. Turn on the printer (e.g. SC03h-xxxx), keep it disconnected from other phones, enable Bluetooth and Location Services, then search again.'
        );
      }
    } catch (err: any) {
      console.error(err);
      const message = err?.message || String(err);
      setBluetoothConnectionError(
        message || 'Printer not found. Turn on SC03h-842D, keep it disconnected from other phones, enable Bluetooth and Location Services, then search again.'
      );
      setIsPrinterConnected(false);
      setPrinter(null);
    }
  };

  const sendTestPrint = async () => {
    if (!printer) {
      alert("Printer is not connected. Please connect first.");
      return;
    }
    try {
      if (printer.getPrinterType() === 'catprinter') {
        const canvas = document.createElement('canvas');
        canvas.width = 384;
        canvas.height = 240;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, 384, 240);
          
          ctx.fillStyle = '#000000';
          ctx.font = 'bold 22px Courier New, monospace';
          ctx.fillText("--- TEST PRINT ---", 70, 45);
          
          ctx.font = '14px Courier New, monospace';
          ctx.fillText(`Status: Connected (iPrint)`, 20, 90);
          ctx.fillText(`Chunk Size: ${bleChunkSize} bytes`, 20, 120);
          ctx.fillText(`Delay: ${bleDelayMs} ms`, 20, 150);
          ctx.fillText(`Time: ${new Date().toLocaleTimeString()}`, 20, 180);
          
          ctx.font = 'bold 26px Courier New, monospace';
          ctx.fillText("SUCCESS!", 130, 225);
        }
        const bytes = ThermalPrinter.canvasToCatPrinter(canvas);
        await printer.print(bytes);
        return;
      }

      const cmds = ThermalPrinter.getCommands();
      const chunks: Uint8Array[] = [];
      chunks.push(cmds.INIT);
      chunks.push(cmds.ALIGN_CENTER);
      chunks.push(cmds.BOLD_ON);
      chunks.push(ThermalPrinter.textToUint8("--- TEST PRINT ---", bleUseCrLf));
      chunks.push(cmds.BOLD_OFF);
      chunks.push(cmds.ALIGN_LEFT);
      chunks.push(ThermalPrinter.textToUint8(`Status: Connected`, bleUseCrLf));
      chunks.push(ThermalPrinter.textToUint8(`Chunk Size: ${bleChunkSize} bytes`, bleUseCrLf));
      chunks.push(ThermalPrinter.textToUint8(`Delay: ${bleDelayMs} ms`, bleUseCrLf));
      chunks.push(ThermalPrinter.textToUint8(`Mode: ${bleForceWriteWithResponse ? 'With Response' : 'Without Response'}`, bleUseCrLf));
      chunks.push(ThermalPrinter.textToUint8(`Ending: ${bleUseCrLf ? 'CRLF (\\r\\n)' : 'LF (\\n)'}`, bleUseCrLf));
      chunks.push(ThermalPrinter.textToUint8(`Time: ${new Date().toLocaleTimeString()}`, bleUseCrLf));
      chunks.push(cmds.ALIGN_CENTER);
      chunks.push(ThermalPrinter.textToUint8("SUCCESS!", bleUseCrLf));
      chunks.push(cmds.FEED_PAPER);
      if (bleSendCutCommand) {
        chunks.push(cmds.CUT);
      }
      
      let totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
      let combined = new Uint8Array(totalLength);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.length;
      }
      
      await printer.print(combined);
    } catch (err: any) {
      alert("Test print failed: " + err.message);
    }
  };

  const handlePrint = async () => {
    if (!isPrinterConnected || !printer) {
      alert("Please connect to a Bluetooth printer first.");
      return;
    }

    try {
      if (printer.getPrinterType() === 'catprinter') {
        const canvas = await captureReceiptCanvas(data, PRINT_SCALE, true);
        const bytes = ThermalPrinter.canvasToCatPrinter(canvas, printer.getCatPrinterEnergy());
        await printer.print(bytes);
        saveToHistory();
        
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.7 }
        });
        return;
      }

      const cmds = ThermalPrinter.getCommands();
      const chunks: Uint8Array[] = [];

      chunks.push(cmds.INIT);
      chunks.push(cmds.ALIGN_CENTER);
      chunks.push(cmds.BOLD_ON);

      if (data.type === 'PETROL') {
        const p = data.petrolDetails;
        chunks.push(cmds.BOLD_ON);
        if (p?.format === 'NEW_HP') {
          chunks.push(cmds.ALIGN_CENTER);
          chunks.push(cmds.TEXT_SIZE_NORMAL);
          chunks.push(ThermalPrinter.textToUint8(data.companyName.toUpperCase()));
          chunks.push(ThermalPrinter.textToUint8(`DEALERS:- ${p?.dealerName || 'HPCL'}`));
          chunks.push(ThermalPrinter.textToUint8(data.address));
          chunks.push(cmds.ALIGN_LEFT);
          const newPetrolRow = (label: string, value: string) => ThermalPrinter.textToUint8(`${label.padEnd(9, ' ')}${value}`);
          chunks.push(newPetrolRow('BILL NO:', p.receiptNo || data.billNumber || ''));
          chunks.push(newPetrolRow('Trns. ID:', p.transactionId || ''));
          chunks.push(newPetrolRow('Atnd. ID:', p.attendantId || ''));
          chunks.push(newPetrolRow('Vehi. No:', p.vehicleNumber || ''));
          chunks.push(newPetrolRow('Date:', data.date));
          chunks.push(newPetrolRow('Time:', data.time));
          chunks.push(newPetrolRow('FP. ID:', p.fipNo || ''));
          chunks.push(newPetrolRow('Nozl. No:', p.nozzleNo || ''));
          chunks.push(newPetrolRow('Fuel:', p.product || 'Petrol'));
          chunks.push(newPetrolRow('Density:', `${(p.density ?? 835.7).toFixed(1)} kg/m3`));
          chunks.push(newPetrolRow('Preset:', p.preset || 'NON PRESET'));
          chunks.push(newPetrolRow('Rate:', `Rs.${(p.ratePerLtr || 0).toFixed(2)}`));
          chunks.push(newPetrolRow('Sale:', `Rs.${(p.amount || 0).toFixed(2)}`));
          chunks.push(newPetrolRow('Volume:', `${(p.volumeLtr || 0).toFixed(2)} Lts.`));
        } else {
          chunks.push(cmds.ALIGN_CENTER);
          chunks.push(cmds.TEXT_SIZE_LARGE);
          chunks.push(ThermalPrinter.textToUint8("WELCOME"));
          chunks.push(ThermalPrinter.textToUint8(`${data.companyName.toUpperCase()}`));
          chunks.push(cmds.TEXT_SIZE_NORMAL);
          chunks.push(ThermalPrinter.textToUint8(data.address));
          chunks.push(ThermalPrinter.textToUint8(`TEL NO: ${p?.telNo}`));
          chunks.push(ThermalPrinter.textToUint8(`RECEIPT NO: ${p?.receiptNo}`));
          chunks.push(ThermalPrinter.textToUint8(`FCC ID: ${p?.fccId}`));
          chunks.push(ThermalPrinter.textToUint8(`FIP NO: ${p?.fipNo}`));
          chunks.push(ThermalPrinter.textToUint8(`NOZZLE NO: ${p?.nozzleNo}`));
          chunks.push(cmds.ALIGN_LEFT);
          chunks.push(cmds.BOLD_ON);
          chunks.push(cmds.TEXT_SIZE_LARGE);
          chunks.push(ThermalPrinter.textToUint8(`PRODUCT: ${p?.product}`));
          chunks.push(ThermalPrinter.textToUint8(`RATE/LTR: ${p?.ratePerLtr.toFixed(2)}`));
          chunks.push(ThermalPrinter.textToUint8(`AMOUNT: ${p?.amount.toFixed(2)}`));
          chunks.push(ThermalPrinter.textToUint8(`VOLUME(LTR): ${p?.volumeLtr.toFixed(2)} lt`));
          chunks.push(cmds.TEXT_SIZE_NORMAL);
          chunks.push(ThermalPrinter.textToUint8(` `));
          chunks.push(ThermalPrinter.textToUint8(`VEH TYPE: ${p?.vehType}`));
          chunks.push(ThermalPrinter.textToUint8(`VEH NO: ${p?.vehicleNumber}`));
          chunks.push(ThermalPrinter.textToUint8(`CUSTOMER: ${p?.customerName || ''}`));
          chunks.push(ThermalPrinter.textToUint8(` `));
          chunks.push(ThermalPrinter.textToUint8(`DATE: ${data.date} ${data.time}`));
          chunks.push(ThermalPrinter.textToUint8(`MODE: ${data.paymentMode}`));
          chunks.push(ThermalPrinter.textToUint8(`LST NO: ${p?.lstNo}`));
          chunks.push(ThermalPrinter.textToUint8(`VAT NO: ${p?.vatNo}`));
          chunks.push(ThermalPrinter.textToUint8(`ATTENDANT: ${p?.attendantId}`));
        }
        chunks.push(cmds.BOLD_OFF);
      } else {
        chunks.push(ThermalPrinter.textToUint8(data.companyName.toUpperCase()));
        chunks.push(cmds.BOLD_OFF);
        chunks.push(ThermalPrinter.textToUint8(data.address));
        if (data.showPhone !== false && data.phone?.trim()) chunks.push(ThermalPrinter.textToUint8(`Phone: ${data.phone}`));
        if (data.showGst !== false && data.gstNumber) chunks.push(ThermalPrinter.textToUint8(`GST: ${data.gstNumber}`));
        
        chunks.push(cmds.ALIGN_LEFT);
        chunks.push(ThermalPrinter.textToUint8(`--------------------------------`));
        chunks.push(ThermalPrinter.textToUint8(`Date: ${data.date}   Time: ${data.time}`));
        chunks.push(ThermalPrinter.textToUint8(`Bill No: ${data.billNumber}`));
        chunks.push(ThermalPrinter.textToUint8(`--------------------------------`));
        
        // Header for items
        chunks.push(ThermalPrinter.textToUint8(`#  ITEM       QTY  RATE TOTAL`));
        chunks.push(ThermalPrinter.textToUint8(`--------------------------------`));
        
        data.items.forEach((item, index) => {
          const noPart = (index + 1).toString().padStart(2);
          const namePart = item.name.substring(0, 10).padEnd(10);
          const qtyPart = item.quantity.toString().padStart(3);
          const ratePart = item.rate.toString().padStart(5);
          const totalPart = item.total.toString().padStart(6);
          chunks.push(ThermalPrinter.textToUint8(`${noPart} ${namePart} ${qtyPart} ${ratePart} ${totalPart}`));
        });
        
        chunks.push(ThermalPrinter.textToUint8(`--------------------------------`));
        chunks.push(cmds.ALIGN_RIGHT);
        chunks.push(ThermalPrinter.textToUint8(`Subtotal: ${data.subtotal.toFixed(2)}`));
        chunks.push(cmds.BOLD_ON);
        chunks.push(ThermalPrinter.textToUint8(`TOTAL: ${data.total.toFixed(2)}`));
        chunks.push(cmds.BOLD_OFF);
      }
      
      chunks.push(cmds.ALIGN_CENTER);
      chunks.push(cmds.FEED_PAPER);
      
      if (data.type === 'PETROL') {
        chunks.push(ThermalPrinter.textToUint8(`***************`));
        chunks.push(ThermalPrinter.textToUint8(`Thank You! Visit Again`));
        chunks.push(ThermalPrinter.textToUint8(`Save Fuel, Save Money.`));
      } else {
        chunks.push(ThermalPrinter.textToUint8(`Thank You! Visit Again`));
      }
      
      chunks.push(cmds.FEED_PAPER);
      if (bleSendCutCommand) {
        chunks.push(cmds.CUT);
      }

      // Flatten chunks
      let totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
      let combined = new Uint8Array(totalLength);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.length;
      }

      await printer.print(combined);
      saveToHistory();
    } catch (error) {
      console.error("Printing failed", error);
      alert("Printing failed. See console for details.");
    }
  };

  if (isSecurityEnabled && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans text-slate-900 selection:bg-emerald-100">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-white p-8 rounded-[32px] shadow-2xl shadow-slate-200/80 border border-slate-100"
        >
          {/* Lock Header */}
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mb-4 shadow-sm shadow-emerald-100">
              <Lock className="w-8 h-8 text-emerald-500 animate-pulse" />
            </div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Dangi Print</h1>
            <p className="text-[10px] font-semibold text-slate-400 mt-1 uppercase tracking-widest">Secured Thermal Engine</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 block">Login ID</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
                  <User className="w-4 h-4" />
                </span>
                <input 
                  type="text"
                  required
                  value={loginIdInput}
                  onChange={(e) => setLoginIdInput(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium placeholder:text-slate-300 text-sm focus:outline-none"
                  placeholder="Enter Login ID"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 block">Password</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
                  <Key className="w-4 h-4" />
                </span>
                <input 
                  type={showPassword ? "text" : "password"}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full pl-11 pr-12 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium placeholder:text-slate-300 text-sm focus:outline-none"
                  placeholder="Enter Password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-4 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-3 bg-red-50 border border-red-100 rounded-2xl text-xs text-red-600 font-bold text-center"
              >
                {loginError}
              </motion.div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 bg-emerald-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 active:scale-[0.98] flex items-center justify-center gap-2 mt-2 cursor-pointer border-none"
            >
              <Unlock className="w-4 h-4" />
              Unlock System
            </button>

            {biometricEnabled && biometricAvailable && (
              <button
                type="button"
                onClick={handleFingerprintLogin}
                className="w-full py-3.5 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-800 transition-all active:scale-[0.98] flex items-center justify-center gap-2 border-none cursor-pointer"
              >
                <Fingerprint className="w-5 h-5 text-emerald-400" />
                Login with Fingerprint
              </button>
            )}
          </form>

          <div className="mt-8 pt-6 border-t border-slate-100 text-center">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Authorized Personnel Only</span>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-28 lg:pb-0 overflow-x-hidden">
      {/* Header */}
      <header className="bg-slate-900/95 backdrop-blur-xl text-white px-3 sm:px-6 py-3.5 shadow-xl sticky top-0 z-40 border-b border-slate-800/80">
        <div className="container mx-auto flex justify-between items-center gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="bg-emerald-500/20 text-emerald-400 p-2 rounded-2xl border border-emerald-500/30 shrink-0">
              <Printer className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
                Dangi Print
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isSecurityEnabled && (
              <button 
                onClick={handleLogout}
                className="flex items-center justify-center gap-1.5 bg-slate-800/80 hover:bg-slate-700 px-3 py-2 rounded-2xl text-xs font-bold transition-all text-slate-300 hover:text-white border border-slate-700/60 cursor-pointer active:scale-95"
                title="Log Out / Lock App"
              >
                <LogOut className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline text-[11px]">Lock</span>
              </button>
            )}
            <button 
              onClick={() => {
                setNewLoginId(localStorage.getItem('tinyprint_username') || '');
                setCredentialsChangeError('');
                setCredentialsChangeSuccess('');
                setShowChangeCredentialsModal(true);
              }}
              className="flex items-center justify-center gap-1.5 bg-slate-800/80 hover:bg-slate-700 px-3 py-2 rounded-2xl text-xs font-bold transition-all text-slate-300 hover:text-white border border-slate-700/60 cursor-pointer active:scale-95"
              title="Security Configuration"
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline text-[11px]">Security</span>
            </button>

            <button 
              onClick={connectPrinter}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-2xl text-xs font-black transition-all border cursor-pointer active:scale-95 shadow-sm ${
                isPrinterConnected 
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30' 
                  : 'bg-emerald-600 text-white hover:bg-emerald-500 border-emerald-500'
              }`}
            >
              <Bluetooth className={`w-3.5 h-3.5 ${isPrinterConnected ? 'text-emerald-400' : 'text-white animate-pulse'}`} />
              <span className="hidden sm:inline text-[11px] uppercase tracking-wider">{isPrinterConnected ? 'Connected' : 'Connect'}</span>
            </button>

            <button
              onClick={() => setShowBluetoothSettingsModal(true)}
              className="p-2 bg-slate-800/80 hover:bg-slate-700 rounded-2xl text-slate-300 hover:text-white transition-all border border-slate-700/60 cursor-pointer flex items-center justify-center shadow-sm active:scale-95"
              title="Bluetooth Printer Settings"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-3 sm:p-6 lg:p-8 grid lg:grid-cols-12 gap-6 lg:gap-8 min-w-0">
        {/* Left Side: Controls & Editor */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5 sm:gap-6 min-w-0">
          
          {/* Bill Type Selector */}
          <div className="bg-white p-1.5 rounded-2xl shadow-sm border border-slate-200/80 grid grid-cols-3 gap-1.5">
            {[
              { id: 'MART', icon: Store, label: 'Super Mart' },
              { id: 'RESTAURANT', icon: Utensils, label: 'Restaurant' },
              { id: 'PETROL', icon: Fuel, label: 'Petrol Bill' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id as BillType)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl transition-all cursor-pointer select-none active:scale-95 ${
                  activeTab === tab.id 
                    ? 'bg-emerald-600 text-white font-black shadow-md shadow-emerald-600/20' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-bold'
                }`}
              >
                <tab.icon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] sm:text-xs uppercase tracking-wider text-center">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* We migrated the PDF cropper to the Direct PDF tab */}

          {/* Form Editor */}
          <div className="bg-white p-6 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100">
            <h2 className="text-lg font-bold mb-6 flex items-center gap-2">
              <Settings className="w-5 h-5 text-emerald-500" />
              Receipt Details
            </h2>

            {/* Saved shop profiles */}
            <div className="mb-6 p-4 bg-emerald-50/60 border border-emerald-100 rounded-2xl">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-black text-emerald-700 uppercase tracking-widest flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5" /> Saved Shop Profiles
                </span>
                {!showProfileSave && (
                  <button
                    type="button"
                    onClick={() => { setProfileNameInput(data.companyName); setShowProfileSave(true); }}
                    className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border-none cursor-pointer active:scale-95"
                  >
                    <Save className="w-3 h-3" /> Save this shop
                  </button>
                )}
              </div>

              {showProfileSave && (
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={profileNameInput}
                    onChange={(e) => setProfileNameInput(e.target.value)}
                    placeholder="Profile name (e.g. Vijayshree)"
                    className="flex-1 min-w-0 px-3 py-2.5 bg-white border-none rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <button type="button" onClick={saveShopProfile} className="px-3.5 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase border-none cursor-pointer">Save</button>
                  <button type="button" onClick={() => setShowProfileSave(false)} className="px-2.5 bg-white text-slate-500 rounded-xl border-none cursor-pointer"><X className="w-4 h-4" /></button>
                </div>
              )}

              {shopProfiles.length === 0 ? (
                <p className="text-[11px] text-slate-400 font-semibold">Fill the shop name, address, phone, GST and logo once, tap "Save this shop", and next time just tap its name here.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {shopProfiles.map(pr => (
                    <div key={pr.id} className="flex items-stretch bg-white border border-emerald-100 rounded-xl overflow-hidden shadow-sm">
                      <button
                        type="button"
                        onClick={() => applyShopProfile(pr)}
                        className="pl-3 pr-2 py-2 text-xs font-bold text-slate-700 flex items-center gap-1.5 border-none bg-transparent cursor-pointer active:bg-emerald-50"
                      >
                        {pr.type === 'RESTAURANT' ? <Utensils className="w-3.5 h-3.5 text-emerald-600" /> : pr.type === 'PETROL' ? <Fuel className="w-3.5 h-3.5 text-emerald-600" /> : <Store className="w-3.5 h-3.5 text-emerald-600" />}
                        {pr.profileName}
                      </button>
                      <button
                        type="button"
                        title="Delete profile"
                        onClick={() => { if (confirm(`Delete profile "${pr.profileName}"?`)) deleteShopProfile(pr.id); }}
                        className="px-2 text-slate-300 hover:text-red-500 border-none bg-transparent cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Company Name</label>
                  <input 
                    type="text" 
                    value={data.companyName}
                    onChange={(e) => setData({...data, companyName: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                    placeholder="Enter Business Name"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Address</label>
                  <textarea 
                    rows={2}
                    value={data.address}
                    onChange={(e) => setData({...data, address: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium resize-none"
                    placeholder="Physical Address"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block">Footer Line 1 (Thank You)</label>
                    <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-500">
                      <input
                        type="checkbox"
                        checked={data.showThankYou !== false}
                        onChange={(e) => setData({...data, showThankYou: e.target.checked})}
                        className="w-4 h-4 accent-emerald-600"
                      />
                      {data.showThankYou !== false ? 'Show' : 'Hide'}
                    </label>
                  </div>
                  {data.showThankYou !== false && (
                    <input
                      type="text"
                      value={data.thankYou || ''}
                      onChange={(e) => setData({...data, thankYou: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                      placeholder={data.type === 'MART' ? 'Thank You For Shopping!' : 'Thank You! Visit Again'}
                    />
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block">Footer Line 2 (Slogan)</label>
                    <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-slate-500">
                      <input
                        type="checkbox"
                        checked={data.showSlogan !== false}
                        onChange={(e) => setData({...data, showSlogan: e.target.checked})}
                        className="w-4 h-4 accent-emerald-600"
                      />
                      {data.showSlogan !== false ? 'Show' : 'Hide'}
                    </label>
                  </div>
                  {data.showSlogan !== false && (
                    <input
                      type="text"
                      value={data.slogan || ''}
                      onChange={(e) => setData({...data, slogan: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                      placeholder={data.type === 'PETROL' ? 'SAVE FUEL, SAVE MONEY, SAVE THE PLANET.' : data.type === 'RESTAURANT' ? 'Enjoy your meal!' : 'Have a nice day'}
                    />
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block">Phone</label>
                      {activeTab !== 'PETROL' && (
                        <label className="flex items-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={data.showPhone !== false}
                            onChange={(e) => setData({...data, showPhone: e.target.checked})}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4.5 bg-slate-200 rounded-full peer peer-focus:ring-2 peer-focus:ring-emerald-500/20 peer-checked:bg-emerald-600 relative after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:after:translate-x-3.5"></div>
                          <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                            {data.showPhone !== false ? 'Show' : 'Hide'}
                          </span>
                        </label>
                      )}
                    </div>
                    <input 
                      type="text" 
                      value={data.phone}
                      onChange={(e) => setData({...data, phone: e.target.value})}
                      disabled={activeTab !== 'PETROL' && data.showPhone === false}
                      className={`w-full px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium ${
                        activeTab !== 'PETROL' && data.showPhone === false ? 'opacity-50 cursor-not-allowed bg-slate-100/50' : ''
                      }`}
                    />
                  </div>
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block">GSTIN</label>
                      <label className="flex items-center gap-1.5 cursor-pointer select-none">
                        <input 
                          type="checkbox" 
                          checked={data.showGst !== false}
                          onChange={(e) => setData({...data, showGst: e.target.checked})}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4.5 bg-slate-200 rounded-full peer peer-focus:ring-2 peer-focus:ring-emerald-500/20 peer-checked:bg-emerald-600 relative after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:after:translate-x-3.5"></div>
                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                          {data.showGst !== false ? 'Show' : 'Hide'}
                        </span>
                      </label>
                    </div>
                    <input 
                      type="text" 
                      value={data.gstNumber}
                      onChange={(e) => setData({...data, gstNumber: e.target.value})}
                      disabled={data.showGst === false}
                      className={`w-full px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium ${
                        data.showGst === false ? 'opacity-50 cursor-not-allowed bg-slate-100/50' : ''
                      }`}
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Date</label>
                    <input 
                      type="date"
                      value={data.date}
                      onChange={(e) => setData({...data, date: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Time</label>
                    <input 
                      type="text"
                      value={data.time}
                      onChange={(e) => setData({...data, time: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                      placeholder="e.g. 14:35"
                    />
                  </div>
                </div>

                {activeTab !== 'PETROL' && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Bill No</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={data.billNumber}
                        onChange={(e) => setData({...data, billNumber: e.target.value})}
                        className="flex-1 min-w-0 px-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium"
                        placeholder="e.g. 1299"
                      />
                      <button
                        type="button"
                        title="Generate a new bill number"
                        onClick={() => setData({...data, billNumber: String(Math.floor(1000 + Math.random() * 9000))})}
                        className="px-3.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 cursor-pointer border-none transition-colors"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'RESTAURANT' && (
                  <div className="space-y-4">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Restaurant Logo Option</label>
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                      {[
                        { id: 'UTENSILS', icon: Utensils, label: 'Classic' },
                        { id: 'COFFEE', icon: Coffee, label: 'Cafe' },
                        { id: 'PIZZA', icon: Pizza, label: 'Pizza' },
                        { id: 'FLAME', icon: Flame, label: 'Grill' },
                        { id: 'BAR', icon: Wine, label: 'Bar' },
                        { id: 'CUSTOM', icon: Camera, label: 'Custom' },
                        { id: 'NONE', icon: Scissors, label: 'None' },
                      ].map((logoOpt) => {
                        const isSelected = data.restaurantLogo === logoOpt.id || 
                          (!data.restaurantLogo && logoOpt.id === 'UTENSILS');
                        return (
                          <button
                            key={logoOpt.id}
                            type="button"
                            onClick={() => setData({
                              ...data,
                              restaurantLogo: logoOpt.id as any
                            })}
                            className={`p-2 border-2 rounded-xl flex flex-col items-center justify-center transition-all ${
                              isSelected 
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-600 shadow-sm font-bold' 
                                : 'border-slate-100 hover:border-slate-200 bg-white text-slate-500'
                            }`}
                          >
                            <div className="w-8 h-8 flex items-center justify-center">
                              {logoOpt.id === 'CUSTOM' && data.restaurantCustomLogoUrl ? (
                                <img src={data.restaurantCustomLogoUrl} alt="Custom Logo" className="max-w-full max-h-full object-contain" referrerPolicy="no-referrer" />
                              ) : logoOpt.id === 'NONE' ? (
                                <span className="text-[10px] uppercase font-black tracking-tighter text-slate-400">Empty</span>
                              ) : (
                                <logoOpt.icon className="w-5 h-5" />
                              )}
                            </div>
                            <span className="text-[9px] font-bold mt-1 tracking-tight truncate w-full text-center">
                              {logoOpt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {data.restaurantLogo === 'CUSTOM' && (
                      <div className="p-3.5 bg-slate-50 rounded-xl border border-dashed border-slate-200 mt-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Upload Custom Restaurant Logo / Icon</label>
                        <div className="flex items-center gap-3">
                          <input 
                            type="file" 
                            id="custom-restaurant-logo-file"
                            accept=".svg,image/svg+xml,image/*" 
                            className="hidden" 
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onload = (event) => {
                                  const result = event.target?.result as string;
                                  setData(prev => ({
                                    ...prev,
                                    restaurantCustomLogoUrl: result
                                  }));
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                          <label 
                            htmlFor="custom-restaurant-logo-file"
                            className="px-3.5 py-1.5 bg-white border border-slate-200 text-xs text-emerald-600 font-bold rounded-xl cursor-pointer hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm"
                          >
                            Choose Logo
                          </label>
                          <div className="text-[10px] text-slate-400 flex-1 truncate">
                            {data.restaurantCustomLogoUrl ? "Logo successfully dynamic-linked!" : "Supports SVG, PNG, JPG files"}
                          </div>
                          {data.restaurantCustomLogoUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setData(prev => ({
                                  ...prev,
                                  restaurantCustomLogoUrl: undefined
                                }));
                              }}
                              className="text-[10px] text-red-500 hover:underline font-bold"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                 {activeTab === 'PETROL' && (
                  <div className="space-y-4">
                    <div className="p-3.5 bg-emerald-50/70 border border-emerald-100 rounded-2xl">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <div>
                          <label className="text-xs font-black text-slate-700 uppercase tracking-widest block">Petrol Bill Format</label>
                          <p className="text-[10px] text-slate-500 mt-0.5">Choose the old receipt or the new service-station receipt.</p>
                        </div>
                        <span className="text-[9px] font-black uppercase tracking-wider text-emerald-700 bg-white px-2 py-1 rounded-lg border border-emerald-100">{data.petrolDetails?.format === 'NEW_HP' ? 'NEW' : 'OLD'}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 p-1 bg-white rounded-xl border border-emerald-100">
                        <button type="button" onClick={() => setData(prev => ({ ...prev, petrolDetails: { ...prev.petrolDetails!, format: 'OLD' } }))} className={`py-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${data.petrolDetails?.format !== 'NEW_HP' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>Old Format</button>
                        <button type="button" onClick={() => setData(prev => ({ ...prev, petrolDetails: { ...prev.petrolDetails!, format: 'NEW_HP' } }))} className={`py-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${data.petrolDetails?.format === 'NEW_HP' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>New Format</button>
                      </div>
                    </div>

                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Petrol Company</label>
                    <div className="grid grid-cols-4 gap-2">
                      {(['JIO_BP', 'HP', 'BHARAT_PETROLEUM', 'INDIAN_OIL', 'NAYARA', 'ESSAR', 'CUSTOM'] as PetrolCompany[]).map(co => {
                        const companyDisplayName: Record<PetrolCompany, string> = {
                          JIO_BP: 'Jio-bp',
                          HP: 'HP',
                          BHARAT_PETROLEUM: 'Bharat Petroleum',
                          INDIAN_OIL: 'Indian Oil',
                          NAYARA: 'Nayara Energy',
                          ESSAR: 'Essar',
                          CUSTOM: 'My Petrol',
                        };
                        const companyShortLabel: Record<PetrolCompany, string> = {
                          JIO_BP: 'Jio-bp',
                          HP: 'HP',
                          BHARAT_PETROLEUM: 'BP',
                          INDIAN_OIL: 'IOC',
                          NAYARA: 'Nayara',
                          ESSAR: 'Essar',
                          CUSTOM: 'Custom',
                        };
                        const knownDisplayNames = Object.values(companyDisplayName);
                        return (
                        <button
                          key={co}
                          type="button"
                          onClick={() => setData({
                            ...data, 
                            companyName: co === 'CUSTOM' ? (knownDisplayNames.includes(data.companyName) ? 'My Petrol' : data.companyName) : companyDisplayName[co],
                            petrolDetails: { ...data.petrolDetails!, company: co }
                          })}
                          className={`p-2 border-2 rounded-xl flex flex-col items-center justify-center transition-all ${
                            data.petrolDetails?.company === co 
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-600 shadow-sm' 
                              : 'border-slate-100 hover:border-slate-200 bg-white'
                          }`}
                        >
                          <div className="w-12 h-12 p-1 flex items-center justify-center overflow-hidden">
                            {co === 'CUSTOM' ? (
                              data.petrolDetails?.customLogoUrl ? (
                                <img src={data.petrolDetails.customLogoUrl} alt="Custom Logo" className="max-w-full max-h-full object-contain" referrerPolicy="no-referrer" />
                              ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-slate-400">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                              )
                            ) : (
                              PETROL_LOGOS[co]
                            )}
                          </div>
                          <span className="text-[9px] font-bold mt-1 tracking-tight truncate w-full text-center">
                            {companyShortLabel[co]}
                          </span>
                        </button>
                        );
                      })}
                    </div>

                    {data.petrolDetails?.format === 'NEW_HP' && (
                      <div className="space-y-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                        <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">New Format Fields</div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Transaction ID</label>
                            <input type="text" value={data.petrolDetails?.transactionId || ''} onChange={(e) => setData(prev => ({ ...prev, petrolDetails: { ...prev.petrolDetails!, transactionId: e.target.value } }))} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" placeholder="TRNS. ID" />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Dealer Name</label>
                            <input type="text" value={data.petrolDetails?.dealerName || ''} onChange={(e) => setData(prev => ({ ...prev, petrolDetails: { ...prev.petrolDetails!, dealerName: e.target.value } }))} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" placeholder="HPCL" />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Density</label>
                            <input type="number" step="0.1" value={data.petrolDetails?.density ?? 835.7} onChange={(e) => setData(prev => ({ ...prev, petrolDetails: { ...prev.petrolDetails!, density: parseFloat(e.target.value) || 0 } }))} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Preset</label>
                            <input type="text" value={data.petrolDetails?.preset || 'NON PRESET'} onChange={(e) => setData(prev => ({ ...prev, petrolDetails: { ...prev.petrolDetails!, preset: e.target.value } }))} className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" />
                          </div>
                        </div>
                      </div>
                    )}

                    {(data.petrolDetails?.company === 'CUSTOM' || data.petrolDetails?.format === 'NEW_HP') && (
                      <div className="p-3.5 bg-slate-50 rounded-xl border border-dashed border-slate-200 mt-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">Upload Custom SVG / Logo Image</label>
                        <div className="flex items-center gap-3">
                          <input 
                            type="file" 
                            id="custom-logo-file"
                            accept=".svg,image/svg+xml,image/*" 
                            className="hidden" 
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onload = (event) => {
                                  const result = event.target?.result as string;
                                  setData(prev => ({
                                    ...prev,
                                    petrolDetails: {
                                      ...prev.petrolDetails!,
                                      customLogoUrl: result
                                    }
                                  }));
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                          <label 
                            htmlFor="custom-logo-file"
                            className="px-3.5 py-1.5 bg-white border border-slate-200 text-xs text-emerald-600 font-bold rounded-xl cursor-pointer hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm"
                          >
                            Choose SVG/Logo
                          </label>
                          <div className="text-[10px] text-slate-400 flex-1 truncate">
                            {data.petrolDetails?.customLogoUrl ? "Logo successfully dynamic-linked!" : "Supports SVG, PNG, JPG files"}
                          </div>
                          {data.petrolDetails?.customLogoUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setData(prev => ({
                                  ...prev,
                                  petrolDetails: {
                                    ...prev.petrolDetails!,
                                    customLogoUrl: undefined
                                  }
                                }));
                              }}
                              className="text-[10px] text-red-500 hover:underline font-bold"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">TEL NO</label>
                         <input type="text" value={data.petrolDetails?.telNo} onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, telNo: e.target.value}})} className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" />
                       </div>
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">RECEIPT NO</label>
                         <input type="text" value={data.petrolDetails?.receiptNo} onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, receiptNo: e.target.value}})} className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" />
                       </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                       <div className="col-span-2">
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Product</label>
                         <input type="text" value={data.petrolDetails?.product} onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, product: e.target.value}})} className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" />
                       </div>
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Rate/Ltr</label>
                         <input 
                           type="number" 
                           step="0.01"
                           value={data.petrolDetails?.ratePerLtr} 
                           onChange={(e) => {
                             const rate = parseFloat(e.target.value) || 0;
                             const amt = data.petrolDetails?.amount || 0;
                             const vol = rate > 0 ? amt / rate : 0;
                             setData({
                               ...data, 
                               petrolDetails: {
                                 ...data.petrolDetails!, 
                                 ratePerLtr: rate,
                                 volumeLtr: parseFloat(vol.toFixed(3))
                               }
                             });
                           }} 
                           className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" 
                         />
                       </div>
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Amount</label>
                         <input type="number" value={data.petrolDetails?.amount} 
                           onChange={(e) => {
                             const amt = parseFloat(e.target.value) || 0;
                             const rate = data.petrolDetails?.ratePerLtr || 0;
                             const vol = rate > 0 ? amt / rate : 0;
                             setData({
                               ...data, 
                               petrolDetails: {
                                 ...data.petrolDetails!, 
                                 amount: amt,
                                 volumeLtr: parseFloat(vol.toFixed(3))
                               }
                             });
                           }} 
                           className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs text-emerald-900 font-bold" />
                       </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Veh No</label>
                         <input type="text" value={data.petrolDetails?.vehicleNumber} onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, vehicleNumber: e.target.value}})} className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" />
                       </div>
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Veh Type</label>
                         <input type="text" value={data.petrolDetails?.vehType} onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, vehType: e.target.value}})} className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs" />
                       </div>
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Volume(Ltr)</label>
                         <input type="number" value={data.petrolDetails?.volumeLtr !== undefined ? parseFloat((data.petrolDetails.volumeLtr).toFixed(3)) : 0} 
                           readOnly 
                           disabled 
                           className="w-full px-4 py-2 bg-slate-100 text-slate-500 border-none rounded-xl focus:outline-none cursor-not-allowed font-semibold text-xs shadow-inner" />
                       </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Customer Name</label>
                         <input 
                           type="text" 
                           placeholder="Blank or enter name"
                           value={data.petrolDetails?.customerName || ''} 
                           onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, customerName: e.target.value}})} 
                           className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs font-medium" 
                         />
                       </div>
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Attendant ID</label>
                         <input 
                           type="text" 
                           value={data.petrolDetails?.attendantId || ''} 
                           onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, attendantId: e.target.value}})} 
                           className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-xs font-medium" 
                         />
                       </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">FCC ID</label>
                         <input type="text" value={data.petrolDetails?.fccId || ''} onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, fccId: e.target.value}})} className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-[10px]" />
                       </div>
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">FIP NO</label>
                         <input type="text" value={data.petrolDetails?.fipNo || ''} onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, fipNo: e.target.value}})} className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-[10px]" />
                       </div>
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">NOZZLE NO</label>
                         <input type="text" value={data.petrolDetails?.nozzleNo || ''} onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, nozzleNo: e.target.value}})} className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-[10px]" />
                       </div>
                       <div>
                         <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">VAT NO</label>
                         <input type="text" value={data.petrolDetails?.vatNo || ''} onChange={(e) => setData({...data, petrolDetails: {...data.petrolDetails!, vatNo: e.target.value}})} className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 text-[10px]" />
                       </div>
                    </div>
                  </div>
                )}
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Payment Mode</label>
                    <div className="flex p-0.5 bg-slate-50 border border-slate-100 rounded-xl gap-1 h-9">
                      {['CASH', 'ONLINE'].map((mode) => (
                        <button
                          key={mode}
                          onClick={() => setData({ ...data, paymentMode: mode })}
                          className={`flex-1 flex items-center justify-center rounded-lg text-xs font-bold transition-all ${
                            data.paymentMode === mode
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'text-slate-500 hover:text-slate-700 bg-transparent'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Font Size</label>
                    <select 
                      value={data.fontSize}
                      onChange={(e) => setData({...data, fontSize: e.target.value as any})}
                      className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium text-xs"
                    >
                      <option value="small">Small</option>
                      <option value="medium">Medium</option>
                      <option value="large">Large</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Font Style</label>
                    <select 
                      value={data.fontStyle}
                      onChange={(e) => setData({...data, fontStyle: e.target.value as any})}
                      className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium text-xs"
                    >
                      <option value="normal">Normal</option>
                      <option value="condensed">Condensed</option>
                      <option value="bold">Bold</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Items Table Editor */}
            {activeTab !== 'PETROL' && (
              <div className="mt-10">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Bill Items</h3>
                  <button 
                    onClick={addItem}
                    className="flex items-center gap-1 text-xs font-bold text-white bg-emerald-600 px-3 py-1.5 rounded-lg hover:bg-emerald-700 transition-colors shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Add Item
                  </button>
                </div>
                
                {/* Mobile: card-based item list — avoids the horizontal scroll a wide
                    table would need on narrow phones, and keeps the delete button
                    always immediately visible instead of requiring a scroll to reach it. */}
                <div className="sm:hidden space-y-3">
                  <AnimatePresence mode="popLayout">
                    {data.items.map((item, index) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-slate-50/50 rounded-2xl p-3"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs font-bold text-slate-400 w-5 text-center shrink-0">{index + 1}</span>
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                            className="flex-1 min-w-0 bg-white rounded-xl px-3 py-2 border-none focus:outline-none font-bold text-slate-700 placeholder:text-slate-300"
                            placeholder="e.g. Bread"
                          />
                          <button
                            onClick={() => removeItem(item.id)}
                            className="p-2 bg-red-50 text-red-500 active:bg-red-100 rounded-xl active:scale-95 shrink-0"
                            title="Remove Item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pl-7">
                          <div>
                            <label className="text-[9px] font-black uppercase tracking-wider text-slate-400">Qty</label>
                            <input
                              type="number"
                              value={item.quantity}
                              onChange={(e) => updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                              className="w-full bg-white rounded-xl px-2 py-1.5 border-none focus:outline-none font-bold text-slate-700"
                            />
                          </div>
                          <div>
                            <label className="text-[9px] font-black uppercase tracking-wider text-slate-400">Rate</label>
                            <input
                              type="number"
                              value={item.rate}
                              onChange={(e) => updateItem(item.id, 'rate', parseFloat(e.target.value) || 0)}
                              className="w-full bg-white rounded-xl px-2 py-1.5 border-none focus:outline-none font-bold text-slate-700"
                            />
                          </div>
                          <div>
                            <label className="text-[9px] font-black uppercase tracking-wider text-slate-400">Total</label>
                            <div className="px-2 py-1.5 font-black text-slate-900">₹{item.total.toFixed(2)}</div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                {/* Desktop/tablet: compact table layout */}
                <div className="hidden sm:block overflow-x-auto w-full min-w-0">
                  <table className="w-full min-w-[480px] text-left text-sm border-separate border-spacing-y-2">
                    <thead>
                      <tr className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em]">
                        <th className="pb-2 w-8">#</th>
                        <th className="pb-2">Description</th>
                        <th className="pb-2">Qty</th>
                        <th className="pb-2">Rate</th>
                        <th className="pb-2 text-right">Total</th>
                        <th className="pb-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      <AnimatePresence mode="popLayout">
                        {data.items.map((item, index) => (
                          <motion.tr 
                            key={item.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-slate-50/50 rounded-2xl group"
                          >
                            <td className="p-2 first:rounded-l-2xl text-center text-xs font-bold text-slate-400">
                              {index + 1}
                            </td>
                            <td className="p-2">
                              <input 
                                type="text" 
                                value={item.name}
                                onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                                className="w-full bg-transparent border-none focus:outline-none font-bold text-slate-700 placeholder:text-slate-300"
                                placeholder="e.g. Bread"
                              />
                            </td>
                            <td className="p-2">
                              <input 
                                type="number" 
                                value={item.quantity}
                                onChange={(e) => updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                                className="w-16 bg-transparent border-none focus:outline-none font-bold text-slate-700"
                              />
                            </td>
                            <td className="p-2">
                              <input 
                                type="number" 
                                value={item.rate}
                                onChange={(e) => updateItem(item.id, 'rate', parseFloat(e.target.value) || 0)}
                                className="w-20 bg-transparent border-none focus:outline-none font-bold text-slate-700 hover:text-emerald-600 transition-colors"
                              />
                            </td>
                            <td className="p-2 text-right font-black text-slate-900">
                              {item.total.toFixed(2)}
                            </td>
                            <td className="p-2 last:rounded-r-2xl pr-3 text-right">
                              <button 
                                onClick={() => removeItem(item.id)}
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all p-2 bg-red-50 sm:bg-transparent text-red-500 hover:text-red-700 hover:bg-red-100 rounded-xl cursor-pointer active:scale-95"
                                title="Remove Item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Total Section */}
            {activeTab !== 'PETROL' && (
              <div className="mt-6 flex flex-col items-end gap-3 pt-6 border-t border-slate-100">
                <div className="flex items-center gap-8 text-sm text-slate-500 font-bold">
                  <span>Subtotal</span>
                  <span className="w-24 text-right">₹{data.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex items-center gap-8 text-xl font-black text-emerald-600 bg-emerald-50 px-6 py-3 rounded-2xl">
                  <span>GRAND TOTAL</span>
                  <span className="w-32 text-right font-mono">₹{data.total.toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>

          <div className="mb-12">
            {/* Quick Actions */}
            <div className="bg-[#121212] p-6 rounded-3xl shadow-2xl flex flex-col items-center text-center text-white max-w-xl mx-auto">
              <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center mb-4">
                <Download className="w-6 h-6" />
              </div>
              <h3 className="font-bold">Generate & Print</h3>
              <p className="text-xs text-white/50 mt-1 mb-4">Print Thermal Receipt or Export PDF</p>
              <div className="flex flex-col gap-3 w-full">
                <button 
                  onClick={handlePrint}
                  className="w-full py-3 bg-emerald-500 text-white rounded-2xl font-black flex items-center justify-center gap-2 hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
                >
                  <Printer className="w-5 h-5" /> PRINT RECEIPT
                </button>

                {/* PDF Export Section */}
                <div className="bg-white/5 p-3 rounded-2xl border border-white/10 text-left">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-white/70 uppercase tracking-wider flex items-center gap-1">
                      <FileDown className="w-3.5 h-3.5 text-blue-400" /> Export Bill PDF
                    </span>
                    <div className="flex bg-black/40 p-0.5 rounded-lg border border-white/10">
                      <button
                        type="button"
                        onClick={() => setPdfExportFormat('58MM')}
                        className={`px-2 py-0.5 text-[9px] font-black rounded-md transition-all cursor-pointer ${
                          pdfExportFormat === '58MM' ? 'bg-blue-600 text-white' : 'text-white/50 hover:text-white'
                        }`}
                      >
                        58mm
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfExportFormat('80MM')}
                        className={`px-2 py-0.5 text-[9px] font-black rounded-md transition-all cursor-pointer ${
                          pdfExportFormat === '80MM' ? 'bg-blue-600 text-white' : 'text-white/50 hover:text-white'
                        }`}
                      >
                        80mm
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfExportFormat('A4')}
                        className={`px-2 py-0.5 text-[9px] font-black rounded-md transition-all cursor-pointer ${
                          pdfExportFormat === 'A4' ? 'bg-blue-600 text-white' : 'text-white/50 hover:text-white'
                        }`}
                      >
                        A4
                      </button>
                    </div>
                  </div>

                  <button 
                    onClick={() => handleExportPdf()}
                    disabled={isExportingPdf}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-blue-600/20 active:scale-95 disabled:opacity-50 cursor-pointer border-none"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>{isExportingPdf ? 'GENERATING PDF...' : 'DOWNLOAD BILL PDF'}</span>
                  </button>
                </div>
                
              </div>
            </div>
          </div>

          {/* Print & Receipt History Card */}
          <div className="bg-white p-6 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 mt-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <div className="flex items-center gap-2.5">
                <div className="bg-emerald-50 text-emerald-600 p-2 rounded-xl">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider">{historyTypeLabel} Receipts History</h2>
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Adjust and Reprint Instantly</p>
                </div>
              </div>
              {typeHistory.length > 0 && (
                <button 
                  onClick={() => {
                    if(confirm(`Clear all ${historyTypeLabel} history? Other bill types are kept.`)) {
                      setHistory(prev => {
                        const updated = prev.filter(h => h.receiptData.type !== activeTab);
                        localStorage.setItem('tinyprint_history', JSON.stringify(updated));
                        return updated;
                      });
                    }
                  }}
                  className="text-[10px] text-red-500 hover:text-red-700 font-bold uppercase tracking-wider hover:underline bg-transparent border-none cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {typeHistory.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center">
                <Clock className="w-10 h-10 text-slate-300 mb-2 animate-pulse" />
                <p className="text-xs font-black text-slate-600 uppercase tracking-widest">No {historyTypeLabel} history yet</p>
                <p className="text-[10px] text-slate-400 font-semibold max-w-sm mt-1 leading-relaxed">
                  Printed receipts from the template generator automatically save here. You'll be able to reprint them with modified dates or amounts in one click!
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin">
                {typeHistory.map((item) => {
                  const rData = item.receiptData;
                  const dateObj = new Date(item.savedAt);
                  const formattedSavedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + dateObj.toLocaleDateString();
                  
                  return (
                    <div 
                      key={item.id} 
                      className="p-3.5 bg-slate-50 hover:bg-slate-100/75 rounded-2xl border border-slate-150 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        {/* Bill Type Badge */}
                        <div className={`px-2.5 py-1.5 rounded-xl font-black text-[9px] uppercase tracking-wider text-center flex flex-col justify-center min-w-[75px] shrink-0 ${
                          rData.type === 'PETROL' 
                            ? 'bg-amber-100 text-amber-700 border border-amber-200' 
                            : rData.type === 'RESTAURANT' 
                              ? 'bg-blue-100 text-blue-700 border border-blue-200' 
                              : 'bg-green-100 text-green-700 border border-green-200'
                        }`}>
                          <span>{rData.type === 'PETROL' ? 'Petrol' : rData.type === 'RESTAURANT' ? 'Restaurant' : 'Super Mart'}</span>
                        </div>
                        
                        <div className="min-w-0">
                          <h4 className="text-xs font-black text-slate-800 uppercase truncate leading-tight tracking-tight">
                            {rData.companyName}
                          </h4>
                          <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase flex items-center gap-1.5">
                            <Calendar className="w-3 h-3 text-emerald-400" />
                            <span>Bill Date: {rData.date} {rData.time}</span>
                          </p>
                          <p className="text-[9px] text-slate-400 font-medium mt-0.5 uppercase">
                            Saved: {formattedSavedTime}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-slate-200/60 shrink-0">
                        <div className="text-right sm:mr-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block leading-none">Total Amount</span>
                          <span className="text-xs font-black text-emerald-600 font-mono">
                            ₹{(rData.type === 'PETROL' ? (rData.petrolDetails?.amount || 0) : rData.total).toFixed(2)}
                          </span>
                        </div>

                        <div className="flex gap-1.5">
                          {/* Export PDF Button */}
                          <button
                            onClick={() => handleExportPdf(item.receiptData)}
                            className="px-2.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 hover:border-blue-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer active:scale-95"
                            title="Export History Bill as PDF"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>

                          {/* Quick Reprint Button */}
                          <button
                            onClick={() => openQuickReprint(item)}
                            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer border-none shadow-sm shadow-emerald-600/10 active:scale-95"
                            title="Reprint with a new Date or Amount"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Reprint</span>
                          </button>
                          
                          {/* Load to Editor */}
                          <button
                            onClick={() => loadHistoryItemToEditor(item)}
                            className="p-2 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-xl transition-all cursor-pointer"
                            title="Load into Main Builder"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => deleteHistoryItem(item.id)}
                            className="p-2 bg-white hover:bg-red-50 text-slate-400 hover:text-red-600 border border-slate-200 hover:border-red-200 rounded-xl transition-all cursor-pointer"
                            title="Delete History Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Virtual Preview */}
        <div className="lg:col-span-5 xl:col-span-4 sticky top-24 self-start min-w-0">
          <div className="relative group">
            {/* Paper Texture Overlay */}
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-900/5 to-slate-900/10 pointer-events-none rounded-[40px] z-10 opacity-50"></div>
            
            <div className="bg-white p-4 pt-12 pb-24 shadow-[0_50px_100px_-20px_rgba(0,0,0,0.15)] rounded-t-[40px] rounded-b-[40px] w-full max-w-[320px] mx-auto overflow-hidden relative border-t-[10px] border-emerald-100">
               
              {/* Receipt Content -> Strictly 2 inches width emulation */}
              <div id="receipt-paper-container" className="mx-auto bg-white w-[288px] min-w-[288px] px-[2px] py-2 text-black antialiased">
                {/* Preview uses the SAME renderer as printing, so screen == paper */}
                <div className="w-full" dangerouslySetInnerHTML={{ __html: renderReceiptHtmlForExport(data) }} />
              </div>
              
              {/* Serrated Edge Bottom */}
              <div className="absolute bottom-0 left-0 right-0 h-4 bg-[radial-gradient(circle_at_2px_0,transparent_1.5px,white_2px)] bg-[length:4px_4px]"></div>
            </div>

            {/* Preview Decoration & Action */}
            <div className="flex flex-col items-center gap-3 mt-6">
              <div className="flex items-center justify-center gap-2 text-slate-400">
                <Info className="w-4 h-4" />
                <span className="text-[10px] font-bold uppercase tracking-widest leading-none">Live Paper Preview (58mm)</span>
              </div>

              <button
                type="button"
                onClick={() => handleExportPdf()}
                disabled={isExportingPdf}
                className="w-[288px] py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50 active:scale-95 border-none"
              >
                <FileDown className="w-4 h-4 text-blue-400" />
                <span>{isExportingPdf ? 'Exporting PDF...' : 'Download PDF Receipt'}</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Floating Mobile Sticky Action Bar (For instant Print, Preview, PDF on Mobile) */}
      <div className="lg:hidden fixed bottom-3 left-3 right-3 z-40 bg-slate-900/95 backdrop-blur-xl border border-slate-800/80 p-2.5 rounded-2xl shadow-2xl flex items-center justify-between gap-2 text-white">
        <button
          type="button"
          onClick={() => setShowMobilePreviewModal(true)}
          className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all active:scale-95 border border-slate-700/60 shadow-sm cursor-pointer"
        >
          <Eye className="w-4 h-4 text-emerald-400" />
          <span>Preview</span>
        </button>

        <button
          type="button"
          onClick={handlePrint}
          className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-lg shadow-emerald-500/20 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print</span>
        </button>

        <button
          type="button"
          onClick={() => handleExportPdf()}
          disabled={isExportingPdf}
          className="py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
          title="Export PDF"
        >
          <FileDown className="w-4 h-4" />
          <span className="hidden sm:inline">PDF</span>
        </button>
      </div>

      {/* Mobile Receipt Live Preview Bottom Sheet Modal */}
      <AnimatePresence>
        {showMobilePreviewModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="bg-slate-900 text-white rounded-t-[32px] sm:rounded-[32px] w-full max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative border-t sm:border border-slate-800/80 flex flex-col items-center"
            >
              {/* Top Grab Handle */}
              <div className="w-12 h-1.5 bg-slate-700 rounded-full mb-4 sm:hidden cursor-pointer" onClick={() => setShowMobilePreviewModal(false)} />

              <div className="flex justify-between items-center w-full mb-4 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2 text-emerald-400">
                  <Eye className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-base font-black tracking-tight text-white">Live Thermal Receipt Preview</h3>
                </div>
                <button 
                  onClick={() => setShowMobilePreviewModal(false)}
                  className="bg-slate-800 p-2 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white border-none cursor-pointer flex items-center justify-center transition-all"
                >
                  <Plus className="w-5 h-5 rotate-45" />
                </button>
              </div>

              {/* Mobile Thermal Paper View Wrapper */}
              <div className="bg-slate-950 p-4 rounded-2xl w-full flex justify-center mb-6 overflow-x-auto border border-slate-800/80 shadow-inner">
                {/* Emulated 2-inch Thermal Receipt */}
                <div className="bg-white text-slate-900 p-4 rounded-xl shadow-2xl scale-[0.92] sm:scale-100 origin-top">
                  <div className="receipt-paper font-mono text-[11px] leading-tight text-slate-800 antialiased mx-auto flex flex-col items-center bg-white px-3 py-4 w-[288px]">
                    {activeTab === 'PETROL' ? (
                      <div className="w-full font-black text-center text-xs">
                        <p className="font-bold text-sm mb-1">{data.companyName || 'PETROL PUMP'}</p>
                        <p className="text-[10px] text-slate-600 mb-3">{data.address}</p>
                        <div className="border-y border-dashed border-slate-400 py-2 my-2 text-left space-y-1 text-[10px]">
                          <div className="flex justify-between"><span>PRODUCT:</span> <span>{data.petrolDetails?.product}</span></div>
                          <div className="flex justify-between"><span>AMOUNT:</span> <span>₹{data.petrolDetails?.amount.toFixed(2)}</span></div>
                          <div className="flex justify-between"><span>VOL (LTR):</span> <span>{data.petrolDetails?.volumeLtr.toFixed(2)}</span></div>
                        </div>
                        <p className="text-[10px] mt-2">DATE: {data.date} {data.time}</p>
                      </div>
                    ) : (
                      <div className="w-full text-center text-xs">
                        <p className="font-bold text-sm mb-1">{data.companyName || 'BUSINESS NAME'}</p>
                        <p className="text-[10px] text-slate-600 mb-3">{data.address}</p>
                        <div className="border-y border-dashed border-slate-400 py-2 my-2 text-left space-y-1 text-[10px]">
                          {data.items.map((item, index) => (
                            <div key={item.id} className="flex justify-between">
                              <span className="truncate max-w-[140px]">{index + 1}. {item.name}</span>
                              <span>{item.quantity} x ₹{item.rate} = ₹{item.total.toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-between font-black text-xs my-2">
                          <span>TOTAL:</span>
                          <span>₹{data.total.toFixed(2)}</span>
                        </div>
                      </div>
                    )}
                    <p className="text-[10px] font-bold text-slate-400 uppercase mt-4">**** THANK YOU ****</p>
                  </div>
                </div>
              </div>

              {/* Modal Action Buttons */}
              <div className="flex items-center gap-3 w-full">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobilePreviewModal(false);
                    handlePrint();
                  }}
                  className="flex-1 py-3.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt Now</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleExportPdf();
                  }}
                  disabled={isExportingPdf}
                  className="py-3.5 px-4 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 border border-slate-700 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <FileDown className="w-4 h-4 text-blue-400" />
                  <span>PDF</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bluetooth Configuration Modal */}
      <AnimatePresence>
        {showBluetoothSettingsModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[60] flex items-center justify-center p-4 font-sans text-slate-900 selection:bg-emerald-100"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white p-6 rounded-[32px] w-full max-w-lg shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-2 text-emerald-600">
                  <Bluetooth className="w-5 h-5 text-emerald-500 animate-pulse" />
                  <h3 className="text-lg font-black tracking-tight">Bluetooth Printer Settings</h3>
                </div>
                <button 
                  onClick={() => setShowBluetoothSettingsModal(false)}
                  className="bg-slate-50 p-2 rounded-full hover:bg-slate-100 text-slate-600 border-none cursor-pointer flex items-center justify-center"
                >
                  <Plus className="w-5 h-5 rotate-45" />
                </button>
              </div>

              <div className="space-y-5 text-sm">
                <p className="text-slate-500 text-xs font-semibold leading-relaxed">
                  Low-cost mini thermal printers (like those from Flipkart or Amazon) use varying Bluetooth Low Energy (BLE) chips. Configure custom UUIDs below if the automatic discovery fails.
                </p>

                {/* Status Indicator */}
                <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
                  isPrinterConnected 
                    ? 'bg-green-50 border-green-200 text-green-800' 
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}>
                  <div className={`w-2.5 h-2.5 rounded-full ${isPrinterConnected ? 'bg-green-500 animate-ping' : 'bg-amber-500'}`} />
                  <div>
                    <span className="text-xs font-black uppercase tracking-wider">Status: </span>
                    <span className="text-xs font-bold">{isPrinterConnected ? 'Connected & Ready' : 'Not Connected'}</span>
                  </div>
                </div>

                {/* Programmatic Iframe Security Warning */}
                {window.self !== window.top && (
                  <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl text-amber-800 space-y-1.5 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-amber-700 flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" /> Web Bluetooth Sandbox Notice
                    </p>
                    <p className="text-[11px] font-semibold leading-relaxed text-amber-700">
                      For security, modern browsers block BLE device discovery when running inside nested iframes (such as the AI Studio live preview panel).
                    </p>
                    <p className="text-[11px] font-bold leading-relaxed text-amber-900">
                      Please click the <strong className="font-extrabold text-amber-950 underline text-amber-950">"Open in new tab"</strong> button in the top-right corner of the preview to run the app directly, connect your printer, and print!
                    </p>
                  </div>
                )}

                {bluetoothConnectionError && (
                  <div className="bg-red-50 border border-red-100 text-red-700 p-4 rounded-2xl">
                    <p className="text-[10px] font-black uppercase tracking-wider text-red-500 mb-1 flex items-center gap-1">
                      <Info className="w-3.5 h-3.5" /> Connection Error
                    </p>
                    <p className="text-xs font-semibold break-words leading-relaxed">{bluetoothConnectionError}</p>
                  </div>
                )}

                {/* Common Presets */}
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-2">Common Quick Presets</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomServiceUuid('0000ffe0-0000-1000-8000-00805f9b34fb');
                        setCustomCharacteristicUuid('0000ffe1-0000-1000-8000-00805f9b34fb');
                      }}
                      className="text-left p-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl text-xs font-bold transition-all text-slate-700 cursor-pointer"
                    >
                      <div className="font-extrabold text-[10px] text-emerald-600 uppercase mb-0.5">Preset 1: HM-10 (Most Common)</div>
                      <div className="text-[10px] text-slate-400 font-mono">Service: ffe0 | Char: ffe1</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomServiceUuid('0000fff0-0000-1000-8000-00805f9b34fb');
                        setCustomCharacteristicUuid('0000fff1-0000-1000-8000-00805f9b34fb');
                      }}
                      className="text-left p-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl text-xs font-bold transition-all text-slate-700 cursor-pointer"
                    >
                      <div className="font-extrabold text-[10px] text-emerald-600 uppercase mb-0.5">Preset 2: JDY-10 / MPT-II</div>
                      <div className="text-[10px] text-slate-400 font-mono">Service: fff0 | Char: fff1</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomServiceUuid('000018f0-0000-1000-8000-00805f9b34fb');
                        setCustomCharacteristicUuid('00002af1-0000-1000-8000-00805f9b34fb');
                      }}
                      className="text-left p-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl text-xs font-bold transition-all text-slate-700 cursor-pointer"
                    >
                      <div className="font-extrabold text-[10px] text-emerald-600 uppercase mb-0.5">Preset 3: Standard Printer</div>
                      <div className="text-[10px] text-slate-400 font-mono">Service: 18f0 | Char: 2af1</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomServiceUuid('49535343-fe7d-4158-706b-657463684953');
                        setCustomCharacteristicUuid('49535343-114d-416d-8e05-667463684953');
                      }}
                      className="text-left p-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl text-xs font-bold transition-all text-slate-700 cursor-pointer"
                    >
                      <div className="font-extrabold text-[10px] text-emerald-600 uppercase mb-0.5">Preset 4: Microchip ISSC</div>
                      <div className="text-[10px] text-slate-400 font-mono">Service: ISSC | Char: ISSC</div>
                    </button>
                  </div>
                </div>

                {/* Custom Inputs */}
                <div className="space-y-3.5">
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1.5">Custom Service UUID (Optional)</label>
                    <input 
                      type="text" 
                      value={customServiceUuid}
                      onChange={(e) => setCustomServiceUuid(e.target.value)}
                      placeholder="e.g. 0000ffe0-0000-1000-8000-00805f9b34fb"
                      className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-slate-800 px-4 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs font-mono transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1.5">Custom Characteristic UUID (Optional)</label>
                    <input 
                      type="text" 
                      value={customCharacteristicUuid}
                      onChange={(e) => setCustomCharacteristicUuid(e.target.value)}
                      placeholder="e.g. 0000ffe1-0000-1000-8000-00805f9b34fb"
                      className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-slate-800 px-4 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs font-mono transition-all"
                    />
                  </div>
                </div>

                {/* Printer Type / Protocol Selection */}
                <div className="bg-slate-50/60 p-4 rounded-2xl border border-slate-100 space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-emerald-700 flex items-center gap-1.5">
                    <Printer className="w-3.5 h-3.5 text-emerald-600" /> Printer Protocol / Mode
                  </div>
                  <div>
                    <select
                      value={printerProtocol}
                      onChange={(e) => {
                        const val = e.target.value as 'esc-pos' | 'cat-printer';
                        setPrinterProtocol(val);
                        localStorage.setItem('dangi_printer_protocol', val);
                      }}
                      className="w-full bg-white text-slate-800 px-3 py-2.5 rounded-xl border border-slate-200 outline-none text-xs font-bold cursor-pointer transition-all focus:border-emerald-500"
                    >
                      <option value="esc-pos">Standard ESC/POS (Normal Text Printers)</option>
                      <option value="cat-printer">CatPrinter / iPrint (pocket graphics-only printers)</option>
                    </select>
                    <p className="text-[9px] text-slate-400 mt-1.5 font-semibold leading-normal">
                      Select <strong>Standard ESC/POS</strong> for general text printers (e.g., MPT-II, JDY-10). Select <strong>CatPrinter / iPrint</strong> for cat-themed and pocket graphics printers (uses 0x51 0x78 packets).
                    </p>
                  </div>
                </div>

                {/* Advanced BLE Connection Tuning */}
                <div className="bg-slate-50/60 p-4 rounded-2xl border border-slate-100 space-y-3.5">
                  <div className="text-[10px] font-black uppercase tracking-widest text-emerald-700 flex items-center gap-1.5">
                    <Settings className="w-3.5 h-3.5" /> BLE Hardware Tuning
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">BLE Chunk Size</label>
                      <select
                        value={bleChunkSize}
                        onChange={(e) => {
                          const size = Number(e.target.value);
                          setBleChunkSize(size);
                          localStorage.setItem('dangi_ble_chunk_size', String(size));
                        }}
                        className="w-full bg-white text-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-200 outline-none text-xs font-semibold cursor-pointer"
                      >
                        <option value={20}>20 bytes (Legacy/Safest)</option>
                        <option value={32}>32 bytes</option>
                        <option value={64}>64 bytes</option>
                        <option value={128}>128 bytes (Recommended)</option>
                        <option value={256}>256 bytes (Fastest)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">Inter-Chunk Delay</label>
                      <select
                        value={bleDelayMs}
                        onChange={(e) => {
                          const delay = Number(e.target.value);
                          setBleDelayMs(delay);
                          localStorage.setItem('dangi_ble_delay_ms', String(delay));
                        }}
                        className="w-full bg-white text-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-200 outline-none text-xs font-semibold cursor-pointer"
                      >
                        <option value={0}>0 ms (No Delay)</option>
                        <option value={5}>5 ms</option>
                        <option value={15}>15 ms (Default)</option>
                        <option value={30}>30 ms (Highly Compatible)</option>
                        <option value={50}>50 ms (Slow Buffer)</option>
                        <option value={100}>100 ms (Super Slow)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">Print Darkness (Cat Printer)</label>
                    <select
                      value={catEnergy}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setCatEnergy(v);
                        localStorage.setItem('dangi_cat_energy_v2', String(v));
                      }}
                      className="w-full bg-white text-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-200 outline-none text-xs font-semibold cursor-pointer"
                    >
                      <option value={ENERGY_LEVELS.LOW}>Light</option>
                      <option value={ENERGY_LEVELS.MEDIUM}>Medium</option>
                      <option value={ENERGY_LEVELS.HIGH}>Dark (Recommended)</option>
                      <option value={ENERGY_LEVELS.MAXIMUM}>Darkest</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">Print Speed (Cat Printer)</label>
                    <select
                      value={catSpeed}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setCatSpeed(v);
                        setCatPrinterSpeed(v);
                        localStorage.setItem('dangi_cat_speed', String(v));
                      }}
                      className="w-full bg-white text-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-200 outline-none text-xs font-semibold cursor-pointer"
                    >
                      <option value={SPEED_LEVELS.AUTO}>Printer default</option>
                      <option value={SPEED_LEVELS.NORMAL}>Normal</option>
                      <option value={SPEED_LEVELS.SLOW}>Slow (Recommended)</option>
                      <option value={SPEED_LEVELS.SLOWER}>Slower</option>
                      <option value={SPEED_LEVELS.SLOWEST}>Slowest</option>
                    </select>
                  </div>

                  <div className="space-y-2 pt-1.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={bleForceWriteWithResponse}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setBleForceWriteWithResponse(val);
                          localStorage.setItem('dangi_ble_force_write', String(val));
                        }}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-slate-600">Force Write with Response (Slower/Secure)</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={bleUseCrLf}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setBleUseCrLf(val);
                          localStorage.setItem('dangi_ble_use_crlf', String(val));
                        }}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-slate-600">Use Carriage Return (\r\n) line-feeds (Recommended)</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={bleSendCutCommand}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setBleSendCutCommand(val);
                          localStorage.setItem('dangi_ble_send_cut', String(val));
                        }}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-slate-600">Send Auto Paper-Cut Command (GS V 0)</span>
                    </label>
                  </div>
                </div>

                {/* GATT Hardware Inspector */}
                {isPrinterConnected && (
                  <div className="bg-slate-50/60 p-4 rounded-2xl border border-slate-100 space-y-3.5">
                    <div className="text-[10px] font-black uppercase tracking-widest text-emerald-700 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-emerald-600 animate-pulse" /> Active GATT Inspector & Live Override
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">Active GATT Service</label>
                        <select
                          value={activeServiceUuid}
                          onChange={(e) => handleSwitchService(e.target.value)}
                          className="w-full bg-white text-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-200 outline-none text-xs font-mono font-semibold cursor-pointer"
                        >
                          {availableServices.length > 0 ? (
                            availableServices.map((uuid) => (
                              <option key={uuid} value={uuid}>
                                {uuid === '000018f0-0000-1000-8000-00805f9b34fb' ? 'Standard Printer (18f0)' :
                                 uuid === '0000ffe0-0000-1000-8000-00805f9b34fb' ? 'HM-10 Serial (ffe0)' :
                                 uuid === '0000fff0-0000-1000-8000-00805f9b34fb' ? 'JDY-10 Serial (fff0)' :
                                 uuid.slice(4, 8) === '1800' ? 'GAP / Generic Access (1800)' :
                                 uuid.slice(4, 8) === '1801' ? 'GATT Service (1801)' :
                                 uuid.slice(4, 8) === '180a' ? 'Device Info (180a - WRONG SERVICE!)' :
                                 uuid}
                              </option>
                            ))
                          ) : (
                            <option value={activeServiceUuid}>{activeServiceUuid}</option>
                          )}
                        </select>
                        <p className="text-[9px] text-slate-400 mt-1 font-semibold">
                          Switch services if the printer is connected but silent. Standard printers use ffe0, fff0, or 18f0. Avoid 180a/1800.
                        </p>
                      </div>

                      <div>
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">Available Characteristics (Click to switch active transmit channel)</label>
                        <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                          {availableCharacteristics.length > 0 ? (
                            availableCharacteristics.map((char: any) => {
                              const charUuid = typeof char === 'string' ? char : (char?.uuid || '');
                              const charProps = (typeof char === 'object' && char?.properties) ? char.properties : undefined;
                              const isWritable = charProps ? !!(charProps.write || charProps.writeWithoutResponse) : true;
                              const isSelected = charUuid === activeCharacteristicUuid;
                              return (
                                <button
                                  key={charUuid || Math.random().toString()}
                                  type="button"
                                  onClick={() => isWritable && handleSwitchCharacteristic(charUuid)}
                                  className={`w-full text-left p-2 rounded-xl text-xs font-mono border transition-all flex items-center justify-between ${
                                    isSelected
                                      ? "bg-emerald-50/80 border-emerald-300 text-emerald-800 shadow-sm"
                                      : isWritable
                                      ? "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 cursor-pointer"
                                      : "bg-slate-100/50 border-slate-100 text-slate-400 cursor-not-allowed"
                                  }`}
                                >
                                  <div className="truncate pr-1.5 font-bold">
                                    {charUuid.length >= 12 ? `${charUuid.slice(4, 8).toUpperCase()}... ${charUuid.slice(-12)}` : charUuid}
                                  </div>
                                  <div className="flex gap-1 shrink-0">
                                    {charProps?.write && (
                                      <span className="bg-blue-50 text-blue-700 px-1 py-0.5 rounded text-[8px] font-black tracking-widest border border-blue-100 uppercase">Write</span>
                                    )}
                                    {charProps?.writeWithoutResponse && (
                                      <span className="bg-emerald-50 text-emerald-700 px-1 py-0.5 rounded text-[8px] font-black tracking-widest border border-emerald-100 uppercase">No-Resp</span>
                                    )}
                                    {isSelected && (
                                      <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded text-[8px] font-black tracking-widest border border-amber-200 uppercase">Active</span>
                                    )}
                                  </div>
                                </button>
                              );
                            })
                          ) : (
                            <div className="text-xs text-slate-400 font-mono italic p-2 bg-white rounded-xl border border-slate-200">
                              {activeCharacteristicUuid || "None discovered"}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Live Diagnostic Testing */}
                {isPrinterConnected && (
                  <div className="bg-emerald-50/40 p-4 rounded-2xl border border-emerald-100/60 flex items-center justify-between">
                    <div className="mr-2 text-left">
                      <h4 className="text-xs font-extrabold text-emerald-800">Connection is Active!</h4>
                      <p className="text-[10px] text-emerald-600 font-semibold leading-normal">Send a custom diagnostic text to test actual printing live.</p>
                    </div>
                    <button
                      type="button"
                      onClick={sendTestPrint}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all border-none cursor-pointer flex items-center gap-1.5 shadow-sm shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5" /> Send Test Line
                    </button>
                  </div>
                )}

                {/* Help Box */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-xs text-slate-500 font-semibold space-y-2 leading-relaxed">
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-emerald-500" /> Troubleshooting Guide
                  </div>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Make sure your printer is turned on and Bluetooth is active on your device.</li>
                    <li>If it fails, download a free BLE scanner app (like <strong>nRF Connect</strong> or <strong>LightBlue</strong>) on your smartphone.</li>
                    <li>Scan for your printer, connect to it in the app, and locate the <strong>Write / Writable</strong> service and characteristic UUIDs.</li>
                    <li>Copy and paste those exact UUIDs into the fields above, then click <strong>Apply & Connect</strong>!</li>
                  </ul>
                </div>

                <div className="flex gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomServiceUuid('');
                      setCustomCharacteristicUuid('');
                      setBluetoothConnectionError('');
                    }}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all border-none cursor-pointer"
                  >
                    Clear Custom
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await connectPrinter();
                    }}
                    className="flex-[2] bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-emerald-100 border-none cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Bluetooth className="w-4 h-4" />
                    Apply & Connect
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Change Credentials / Security Configuration Modal */}
      <AnimatePresence>
        {showChangeCredentialsModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[60] flex items-center justify-center p-4 font-sans text-slate-900 selection:bg-emerald-100"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white p-6 rounded-[32px] w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-2 text-emerald-600">
                  <Shield className="w-5 h-5 text-emerald-500" />
                  <h3 className="text-lg font-black tracking-tight">Security Configuration</h3>
                </div>
                <button 
                  onClick={() => setShowChangeCredentialsModal(false)}
                  className="bg-slate-50 p-2 rounded-full hover:bg-slate-100 text-slate-600 border-none cursor-pointer flex items-center justify-center"
                >
                  <Plus className="w-5 h-5 rotate-45" />
                </button>
              </div>

              {/* Toggle Protection */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 mb-6 flex justify-between items-center">
                <div>
                  <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">Enable Password Protection</h4>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Require Login ID and password to access generator</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleSecurity(!isSecurityEnabled)}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 border-none cursor-pointer flex items-center ${
                    isSecurityEnabled ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`bg-white w-5 h-5 rounded-full shadow transition-transform ${
                      isSecurityEnabled ? 'transform translate-x-5' : ''
                    }`}
                  />
                </button>
              </div>

              {isSecurityEnabled && (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 mb-6 flex justify-between items-center gap-3">
                  <div>
                    <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5"><Fingerprint className="w-4 h-4 text-emerald-600" /> Fingerprint Login</h4>
                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                      {biometricAvailable
                        ? 'Unlock the app with your phone fingerprint'
                        : 'Works in the installed Android app, after you add a fingerprint in phone Settings'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!biometricAvailable}
                    onClick={() => handleToggleBiometric(!biometricEnabled)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 border-none cursor-pointer flex items-center disabled:opacity-40 disabled:cursor-not-allowed ${
                      biometricEnabled && biometricAvailable ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <div className={`bg-white w-5 h-5 rounded-full shadow transition-transform ${biometricEnabled && biometricAvailable ? 'transform translate-x-5' : ''}`} />
                  </button>
                </div>
              )}

              {isSecurityEnabled && (
                <form onSubmit={handleSaveCredentials} className="space-y-4">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block border-b border-slate-100 pb-1">Change Authentication Credentials</span>
                  
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">New Login ID</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                        <User className="w-3.5 h-3.5" />
                      </span>
                      <input 
                        type="text"
                        required
                        value={newLoginId}
                        onChange={(e) => setNewLoginId(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium text-xs focus:outline-none"
                        placeholder="Enter New Login ID"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">New Password</label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                          <Key className="w-3.5 h-3.5" />
                        </span>
                        <input 
                          type="password"
                          required
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium text-xs focus:outline-none"
                          placeholder="Password"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Confirm Password</label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                          <Key className="w-3.5 h-3.5" />
                        </span>
                        <input 
                          type="password"
                          required
                          value={newPasswordConfirm}
                          onChange={(e) => setNewPasswordConfirm(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-medium text-xs focus:outline-none"
                          placeholder="Confirm"
                        />
                      </div>
                    </div>
                  </div>

                  {credentialsChangeError && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-600 font-bold text-center">
                      {credentialsChangeError}
                    </div>
                  )}

                  {credentialsChangeSuccess && (
                    <div className="p-3 bg-green-50 border border-green-100 rounded-xl text-xs text-green-600 font-bold text-center flex items-center justify-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
                      {credentialsChangeSuccess}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3 bg-emerald-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-md active:scale-95 cursor-pointer border-none"
                  >
                    Save Security Settings
                  </button>
                </form>
              )}

              <div className="text-[9px] text-slate-400 font-semibold leading-relaxed mt-4 pt-4 border-t border-slate-100 text-center uppercase tracking-wider">
                Active Username: <strong className="text-slate-600 font-bold">{localStorage.getItem('tinyprint_username') || 'Not configured'}</strong>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Reprint Modal */}
      <AnimatePresence>
        {showQuickReprintModal && selectedHistoryItem && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[60] flex items-center justify-center p-4 font-sans text-slate-900 selection:bg-emerald-100"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white p-6 sm:p-7 rounded-[32px] w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-4 mb-5">
                <div className="flex items-center gap-2 text-emerald-600">
                  <Printer className="w-5 h-5 text-emerald-500 shrink-0" />
                  <div>
                    <h3 className="text-base font-black tracking-tight uppercase">Quick Reprint Customizer</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Change Date or Amount & Print</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowQuickReprintModal(false)}
                  className="bg-slate-50 p-2 rounded-full hover:bg-slate-100 text-slate-600 border-none cursor-pointer flex items-center justify-center"
                >
                  <Plus className="w-5 h-5 rotate-45" />
                </button>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 mb-5 text-[11px] leading-tight text-slate-500 font-semibold uppercase flex items-center justify-between">
                <span>Template: <strong className="text-slate-800 font-black truncate max-w-[180px] block">{selectedHistoryItem.receiptData.companyName}</strong></span>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-lg text-[9px] font-black shrink-0">{selectedHistoryItem.receiptData.type}</span>
              </div>

              <div className="space-y-4">
                {/* Bill No Input */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">{selectedHistoryItem.receiptData.type === 'PETROL' ? 'Bill / Receipt No' : 'Bill No'}</label>
                  <input
                    type="text"
                    value={quickBillNo}
                    onChange={(e) => setQuickBillNo(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-semibold text-xs focus:outline-none"
                    placeholder="Bill number"
                  />
                </div>

                {/* Date Input */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">New Bill Date</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                      <Calendar className="w-3.5 h-3.5" />
                    </span>
                    <input 
                      type="date"
                      required
                      value={quickDate}
                      onChange={(e) => setQuickDate(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-semibold text-xs focus:outline-none"
                    />
                  </div>
                </div>

                {/* Time Input */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">New Bill Time</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                      <Clock className="w-3.5 h-3.5" />
                    </span>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. 14:32"
                      value={quickTime}
                      onChange={(e) => setQuickTime(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-semibold text-xs focus:outline-none"
                    />
                  </div>
                </div>

                {/* Amount Input */}
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">New Grand Total (₹)</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                      <IndianRupee className="w-3.5 h-3.5 text-slate-400" />
                    </span>
                    <input 
                      type="number"
                      step="0.01"
                      required
                      value={quickAmount}
                      onChange={(e) => setQuickAmount(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-emerald-50 text-emerald-900 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-black text-xs focus:outline-none"
                      placeholder="Enter Target Amount"
                    />
                  </div>
                  <p className="text-[9px] text-slate-400 font-medium mt-1 leading-normal uppercase">
                    {selectedHistoryItem.receiptData.type === 'PETROL' 
                      ? 'Re-calculates volume (liters) using station rate per liter.' 
                      : 'Proportionally scales rates of all items to perfectly match total.'}
                  </p>
                </div>

                {/* Customer Name Input (Only Petrol) */}
                {selectedHistoryItem.receiptData.type === 'PETROL' && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 block">Customer Name</label>
                    <input 
                      type="text"
                      value={quickCustomerName}
                      onChange={(e) => setQuickCustomerName(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-semibold text-xs focus:outline-none"
                      placeholder="Leave empty for blank"
                    />
                  </div>
                )}
              </div>

              {/* Instant Before/After Comparison Preview Card */}
              <div className="mt-5 p-3.5 bg-slate-50 border border-slate-150 rounded-2xl grid grid-cols-2 gap-4">
                <div className="border-r border-slate-200 pr-2">
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block mb-1">Original Receipt</span>
                  <div className="text-[10px] font-black text-slate-700 truncate uppercase">
                    Date: {selectedHistoryItem.receiptData.date}
                  </div>
                  <div className="text-xs font-black text-slate-500 mt-1 font-mono">
                    ₹{(selectedHistoryItem.receiptData.type === 'PETROL' 
                      ? (selectedHistoryItem.receiptData.petrolDetails?.amount || 0) 
                      : selectedHistoryItem.receiptData.total).toFixed(2)}
                  </div>
                </div>

                <div className="pl-2">
                  <span className="text-[8px] font-black text-emerald-400 uppercase tracking-widest block mb-1">Custom Print Preview</span>
                  <div className="text-[10px] font-black text-emerald-700 truncate uppercase">
                    Date: {quickDate || '...'}
                  </div>
                  <div className="text-xs font-black text-emerald-600 mt-1 font-mono">
                    ₹{(parseFloat(quickAmount) || 0).toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-3 gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => setShowQuickReprintModal(false)}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs uppercase tracking-widest transition-all active:scale-95 cursor-pointer border-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleQuickReprintExportPdf}
                  disabled={isExportingPdf}
                  className="py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer border-none flex items-center justify-center gap-1 shadow-md shadow-blue-600/10 disabled:opacity-50"
                  title="Export this customized bill directly as PDF"
                >
                  <FileDown className="w-4 h-4 shrink-0" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuickPrint}
                  className={`py-3 text-white rounded-xl font-black text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer border-none flex items-center justify-center gap-1 shadow-lg ${
                    isPrinterConnected 
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/10' 
                      : 'bg-emerald-400 cursor-not-allowed opacity-75'
                  }`}
                  disabled={!isPrinterConnected}
                  title={!isPrinterConnected ? "Connect printer to print" : "Send to printer"}
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>Print</span>
                </button>
              </div>

              {!isPrinterConnected && (
                <div className="text-center text-[9px] text-amber-600 font-bold uppercase mt-3 leading-normal">
                  ⚠️ Connect to a Bluetooth printer first to send receipts!
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>


      {/* Custom Font Logic for virtual paper */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&display=swap');
        .receipt-paper {
          font-family: 'Courier Prime', monospace;
          background: white;
          filter: contrast(1.1) brightness(1.02);
          width: 250px;
          font-size: ${data.fontSize === 'small' ? '9px' : data.fontSize === 'medium' ? '11px' : '13px'};
          font-weight: ${activeTab === 'PETROL' || data.fontStyle === 'bold' ? '700' : '400'};
          letter-spacing: ${data.fontStyle === 'condensed' ? '-0.5px' : 'normal'};
        }
        .cursor-edit {
          border-bottom: 1px dashed transparent;
        }
        .cursor-edit:hover {
          border-bottom-color: currentColor;
          background: rgba(0,0,0,0.05);
        }
      `}</style>
      
      {/* Elegantly Crafted Footer */}
      <footer className="w-full bg-white border-t border-slate-200/60 py-6 mt-12 text-center select-none font-sans">
        <div className="container mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest leading-none">
            &copy; 2026 Dangi Print. All Rights Reserved.
          </p>
          <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest leading-none flex items-center justify-center gap-1.5">
            Created by <span className="text-emerald-600 border-b-2 border-emerald-300 font-black">Birendra Dangi</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
