const UMY_CATEGORIES = [
  ['Jaringan Komputer', 'Router, Managed Switch, Access Point & perangkat praktikum jaringan', 'Lab Jaringan TI, Gedung Siti Walidah Lt. 3 UMY', 'network'],
  ['IoT & Embedded', 'Mikrokontroler ESP32, Raspberry Pi, Arduino & modul sensor IoT', 'Lab Embedded & IoT TI, Gedung Siti Walidah Lt. 2 UMY', 'chip'],
  ['Kabel & Tester', 'Kabel UTP Cat6, Fiber Patch Cord, Crimping Tool & LAN Tester', 'Lab Infrastruktur TI, Gedung Siti Walidah Lt. 3 UMY', 'cable'],
  ['Computer Vision & VR', 'Webcam 4K, Headset VR & perangkat uji grafika komputer/AI', 'Lab Multimedia & AI TI, Gedung Siti Walidah Lt. 2 UMY', 'vision'],
  ['Keamanan Siber', 'Security Key, Adapter Audit WiFi & perangkat forensik jaringan', 'Lab Cyber Security TI, Gedung Siti Walidah Lt. 3 UMY', 'security'],
  ['Mobile & Debugging', 'Smartphone uji Android/iOS, USB-C Debug Hub & perangkat PAM', 'Lab Pemrograman Mobile TI, Gedung Siti Walidah Lt. 2 UMY', 'mobile'],
]

const UMY_EQUIPMENTS = [
  ['Jaringan Komputer', 'TI-RTR-01', 'MikroTik hEX RB750Gr3', 'MikroTik', 10, { Ports: '5x Gigabit Ethernet', CPU: '880MHz Dual Core', OS: 'RouterOS v7' }],
  ['Jaringan Komputer', 'TI-SWT-04', 'Cisco Catalyst 2960-L 24-Port', 'Cisco', 5, { Ports: '24x GigE + 4 SFP', Managed: 'Layer 2 CLI', Power: 'AC 220V' }],
  ['Jaringan Komputer', 'TI-AP-07', 'Ubiquiti UniFi 6 Pro AP', 'Ubiquiti', 6, { Standar: 'Wi-Fi 6 (AX5400)', PoE: '802.3at PoE+', Cakupan: 'Lab Jaringan TI' }],
  ['IoT & Embedded', 'IOT-ESP-12', 'ESP32 DevKit V1 + Sensor Kit', 'Espressif', 20, { Tegangan: '3.3V / USB 5V', Koneksi: 'WiFi 2.4GHz & BLE', Isi: 'DHT22, Ultrasonic, Relay' }],
  ['IoT & Embedded', 'IOT-RPI-03', 'Raspberry Pi 5 8GB Starter Kit', 'Raspberry Pi', 8, { RAM: '8 GB LPDDR4X', CPU: 'Quad-Core Cortex-A76', Storage: 'MicroSD 64GB' }],
  ['IoT & Embedded', 'IOT-ARD-05', 'Arduino Mega 2560 + Breadboard', 'Arduino', 14, { PinDigital: '54 I/O Pins', Analog: '16 Input', Kabel: 'USB Type-B + Jumper' }],
  ['Kabel & Tester', 'CBL-UTP-09', 'Kabel UTP Cat6 Patch Cord 5m', 'Belden', 30, { Panjang: '5 Meter', Tipe: 'Straight RJ45', Bandwidth: '10 Gbps' }],
  ['Kabel & Tester', 'CBL-TST-02', 'LAN Cable Tester & Crimping Kit', 'Fluke / Tekiro', 10, { Support: 'RJ45 Cat5e/Cat6 & RJ11', Kelengkapan: 'Crimping + Stripping' }],
  ['Computer Vision & VR', 'CVR-CAM-01', 'Logitech Brio 4K StreamCam + Tripod', 'Logitech', 6, { Resolusi: '4K UHD 30fps', Koneksi: 'USB-C 3.0', Penggunaan: 'Computer Vision & AI' }],
  ['Computer Vision & VR', 'CVR-VR-02', 'Meta Quest 3 128GB Dev Kit', 'Meta', 3, { Storage: '128 GB', Resolusi: '2064x2208 per mata', Penggunaan: 'Grafika & VR Lab TI' }],
  ['Keamanan Siber', 'SEC-YUB-01', 'YubiKey 5C NFC Hardware Key', 'Yubico', 8, { Protokol: 'FIDO2, WebAuthn, PGP', Interface: 'USB-C & NFC', Penggunaan: 'Praktikum Kriptografi' }],
  ['Mobile & Debugging', 'MOB-AND-01', 'Samsung Galaxy A55 5G (Uji PAM)', 'Samsung', 6, { OS: 'Android 14 / One UI', RAM: '8 GB / 256 GB', Status: 'USB Debugging Ready' }],
]

async function seedLabTiUmy({ Category, Equipment }, transaction) {
  const catMap = {}
  for (const [name, description, lab_location, icon_key] of UMY_CATEGORIES) {
    const [cat] = await Category.findOrCreate({
      transaction,
      where: { name },
      defaults: { description, lab_location, icon_key },
    })
    catMap[name] = cat.id
  }
  for (const [catName, code, name, brand_model, total, specs] of UMY_EQUIPMENTS) {
    await Equipment.findOrCreate({
      transaction,
      where: { code },
      defaults: {
        name,
        brand_model,
        category_id: catMap[catName],
        total_stock: total,
        available_stock: total,
        condition_status: 'BAIK',
        specifications_json: specs,
      },
    })
  }
}

module.exports = { UMY_CATEGORIES, UMY_EQUIPMENTS, seedLabTiUmy }
