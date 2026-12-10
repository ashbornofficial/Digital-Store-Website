import type { AdminLanguage } from '../types';

export interface AdminTranslations {
  dir: 'ltr' | 'rtl';
  brandLabel: string;
  nav: {
    overview: string;
    products: string;
    orders: string;
    gateways: string;
    coupons: string;
    suppliers: string;
    customers: string;
    chat: string;
    notifications: string;
    staff: string;
    seo: string;
    settings: string;
  };
  kpi: {
    revenue: string;
    orders: string;
    delivered: string;
    pendingManual: string;
    avgOrder: string;
    lowStock: string;
  };
  actions: {
    exportPdf: string;
    exportExcel: string;
    addProduct: string;
    addCoupon: string;
    addSupplier: string;
    addStaff: string;
    fulfillOrder: string;
    sendBroadcast: string;
    signOut: string;
    openStorefront: string;
  };
  labels: {
    language: string;
    role: string;
    encryptedGateways: string;
    recentOrders: string;
    revenueTrend: string;
    gatewayMix: string;
    stockPool: string;
    autoDelivery: string;
    manualDelivery: string;
  };
}

export const ADMIN_I18N: Record<AdminLanguage, AdminTranslations> = {
  en: {
    dir: 'ltr',
    brandLabel: 'Store Console',
    nav: {
      overview: 'Overview',
      products: 'Products & Stock',
      orders: 'Orders',
      gateways: 'Payment Gateways',
      coupons: 'Coupons',
      suppliers: 'Suppliers',
      customers: 'Customers',
      chat: 'Live Support',
      notifications: 'Emails & Push',
      staff: 'Staff & RBAC',
      seo: 'SEO Manager',
      settings: 'Settings',
    },
    kpi: {
      revenue: 'Total Revenue',
      orders: 'Total Orders',
      delivered: 'Delivered',
      pendingManual: 'Manual Queue',
      avgOrder: 'Avg. Order Value',
      lowStock: 'Low Stock Alerts',
    },
    actions: {
      exportPdf: 'Export PDF',
      exportExcel: 'Export Excel',
      addProduct: 'New Product',
      addCoupon: 'New Coupon',
      addSupplier: 'Add Supplier',
      addStaff: 'Invite Staff',
      fulfillOrder: 'Fulfill & Deliver',
      sendBroadcast: 'Send Push Broadcast',
      signOut: 'Sign Out',
      openStorefront: 'View Storefront',
    },
    labels: {
      language: 'Language',
      role: 'Role',
      encryptedGateways: 'Encrypted Payment Processors',
      recentOrders: 'Recent Transactions',
      revenueTrend: 'Revenue & Order Volume',
      gatewayMix: 'Gateway Share',
      stockPool: 'License Key Pool',
      autoDelivery: 'Auto Delivery',
      manualDelivery: 'Manual Delivery',
    },
  },
  hi: {
    dir: 'ltr',
    brandLabel: 'स्टोर कंट्रोल पैनल',
    nav: {
      overview: 'एनालिटिक्स',
      products: 'प्रोडक्ट्स और स्टॉक',
      orders: 'ऑर्डर्स',
      gateways: 'पेमेंट गेटवे',
      coupons: 'डिस्काउंट कूपन',
      suppliers: 'सप्लायर्स',
      customers: 'ग्राहक',
      chat: 'लाइव चैट सपोर्ट',
      notifications: 'ईमेल और पुश अलर्ट',
      staff: 'स्टाफ और रोल',
      seo: 'SEO मेटाडेटा',
      settings: 'सेटिंग्स',
    },
    kpi: {
      revenue: 'कुल आय',
      orders: 'कुल ऑर्डर',
      delivered: 'डिलीवर हुए',
      pendingManual: 'मैनुअल कतार',
      avgOrder: 'औसत ऑर्डर मूल्य',
      lowStock: 'लो स्टॉक अलर्ट',
    },
    actions: {
      exportPdf: 'PDF डाउनलोड',
      exportExcel: 'Excel डाउनलोड',
      addProduct: 'नया प्रोडक्ट',
      addCoupon: 'नया कूपन',
      addSupplier: 'सप्लायर जोड़ें',
      addStaff: 'स्टाफ जोड़ें',
      fulfillOrder: 'मैनुअल डिलीवरी भेजें',
      sendBroadcast: 'पुश नोटिफिकेशन भेजें',
      signOut: 'लॉग आउट',
      openStorefront: 'स्टोर देखें',
    },
    labels: {
      language: 'भाषा',
      role: 'भूमिका',
      encryptedGateways: 'एन्क्रिप्टेड पेमेंट गेटवे',
      recentOrders: 'हाल के ट्रांज़ैक्शन',
      revenueTrend: 'आय और ऑर्डर ग्राफ़',
      gatewayMix: 'गेटवे हिस्सेदारी',
      stockPool: 'लाइसेंस की पूल',
      autoDelivery: 'ऑटो डिलीवरी',
      manualDelivery: 'मैनुअल डिलीवरी',
    },
  },
  es: {
    dir: 'ltr',
    brandLabel: 'Consola de Tienda',
    nav: {
      overview: 'Resumen',
      products: 'Productos y Stock',
      orders: 'Pedidos',
      gateways: 'Pasarelas de Pago',
      coupons: 'Cupones',
      suppliers: 'Proveedores',
      customers: 'Clientes',
      chat: 'Soporte en Vivo',
      notifications: 'Correos y Push',
      staff: 'Personal y RBAC',
      seo: 'Gestor SEO',
      settings: 'Ajustes',
    },
    kpi: {
      revenue: 'Ingresos Totales',
      orders: 'Pedidos Totales',
      delivered: 'Entregados',
      pendingManual: 'Cola Manual',
      avgOrder: 'Ticket Promedio',
      lowStock: 'Stock Bajo',
    },
    actions: {
      exportPdf: 'Exportar PDF',
      exportExcel: 'Exportar Excel',
      addProduct: 'Nuevo Producto',
      addCoupon: 'Nuevo Cupón',
      addSupplier: 'Nuevo Proveedor',
      addStaff: 'Invitar Staff',
      fulfillOrder: 'Entregar Pedido',
      sendBroadcast: 'Enviar Alerta Push',
      signOut: 'Cerrar Sesión',
      openStorefront: 'Ver Tienda',
    },
    labels: {
      language: 'Idioma',
      role: 'Rol',
      encryptedGateways: 'Pasarelas Cifradas',
      recentOrders: 'Transacciones Recientes',
      revenueTrend: 'Ingresos y Pedidos',
      gatewayMix: 'Distribución por Pasarela',
      stockPool: 'Claves de Licencia',
      autoDelivery: 'Entrega Automática',
      manualDelivery: 'Entrega Manual',
    },
  },
  ar: {
    dir: 'rtl',
    brandLabel: 'لوحة إدارة المتجر',
    nav: {
      overview: 'التحليلات',
      products: 'المنتجات والمخزون',
      orders: 'الطلبات',
      gateways: 'بوابات الدفع',
      coupons: 'الكوبونات',
      suppliers: 'الموردون',
      customers: 'العملاء',
      chat: 'الدعم المباشر',
      notifications: 'البريد والإشعارات',
      staff: 'الفريق والصلاحيات',
      seo: 'إدارة SEO',
      settings: 'الإعدادات',
    },
    kpi: {
      revenue: 'إجمالي الإيرادات',
      orders: 'إجمالي الطلبات',
      delivered: 'تم التسليم',
      pendingManual: 'قيد التسليم اليدوي',
      avgOrder: 'متوسط الطلب',
      lowStock: 'تنبيهات المخزون',
    },
    actions: {
      exportPdf: 'تصدير PDF',
      exportExcel: 'تصدير Excel',
      addProduct: 'منتج جديد',
      addCoupon: 'كوبون جديد',
      addSupplier: 'إضافة مورد',
      addStaff: 'دعوة موظف',
      fulfillOrder: 'تسليم الطلب',
      sendBroadcast: 'إرسال إشعار للجميع',
      signOut: 'تسجيل الخروج',
      openStorefront: 'عرض المتجر',
    },
    labels: {
      language: 'اللغة',
      role: 'الصلاحية',
      encryptedGateways: 'بوابات الدفع المشفرة',
      recentOrders: 'أحدث المعاملات',
      revenueTrend: 'نمو الإيرادات والطلبات',
      gatewayMix: 'توزيع بوابات الدفع',
      stockPool: 'مفاتيح التفعيل',
      autoDelivery: 'تسليم تلقائي',
      manualDelivery: 'تسليم يدوي',
    },
  },
};
