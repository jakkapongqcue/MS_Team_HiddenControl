# MS Teams Hidden Control (Chrome Extension)

Chrome / Edge Extension (Manifest V3) สำหรับซ่อนแถบ UI ของ **Microsoft Teams (Web)** เพื่อให้หน้าจอการประชุมหรือพรีเซนต์งานสะอาดตาและมีพื้นที่แสดงผลเต็มที่

## ฟีเจอร์หลัก

สามารถเลือกเปิด/ปิดการซ่อนแยกอิสระได้ 3 ส่วน:
1. **Meeting Control Bar (กรอบสีเหลือง)** — แถบควบคุมการประชุมด้านบน (Timer, Chat, People, Raise, React, View, Controls, Notes, Copilot, Apps, More, Camera, Mic, Share, Leave)
2. **Top Search / Header Bar (กรอบสีแดงด้านบน)** — แถบค้นหาและหัวหน้าต่างด้านบน
3. **Left Navigation Bar (กรอบสีแดงด้านซ้าย)** — แถบเมนูด้านซ้าย (Activity, Chat, Teams, Calendar, Calls, OneDrive...)

ฟีเจอร์เสริม:
- **Focus on Content: ไร้ขอบขาว**: ลบขอบขาว มุมมน และช่องว่างรอบหน้าจอแชร์โดยอัตโนมัติเมื่ออยู่ในโหมด Focus on content
- **Quick Presets**: ปุ่มลัดใน Popup สำหรับเลือก `ซ่อนทั้งหมด`, `เฉพาะ Meeting`, หรือ `แสดงทั้งหมด`
- **Hover to Reveal**: ชี้เมาส์ที่ขอบบนสุดของหน้าจอเพื่อเลื่อนแสดง Meeting Control Bar ชั่วคราว ซ่อนกลับอัตโนมัติใน 0.45 วินาทีเมื่อนำเมาส์ออก หรือคลิกบนหน้าจอ content เพื่อซ่อนทันที
- **Auto-Hide Cursor**: ซ่อนเคอร์เซอร์เมาส์อัตโนมัติในห้องประชุมเมื่อไม่มีการขยับเมาส์เกิน 0.45 วินาที (ขยับเมาส์เพื่อแสดงกลับมาทันที)
- **Floating Quick Button**: ปุ่มลอยขนาดเล็กมุมขวาล่างสำหรับสลับซ่อน/แสดงได้อย่างรวดเร็วโดยไม่ต้องเปิด Popup (ลากย้ายตำแหน่งได้)
- **Live Detection Status**: แสดงสถานะใน Popup ว่าหน้า Teams ปัจจุบันตรวจพบแถบใดบ้าง พร้อมปุ่ม `Refresh / รีเฟรช` สำหรับค้นหา DOM ใหม่
- **Extension Options & Language Selector**: หน้าตั้งค่าเต็มรูปแบบ (`options.html`) เปิดได้จากปุ่มเฟืองใน Popup หรือ Extension Details รองรับการสลับภาษา **English (Default)** และ **ไทย (Thai)** รวมถึงรีเซ็ตตำแหน่งปุ่มลอยหรือคืนค่าเริ่มต้นทั้งหมด

---

## วิธีติดตั้ง (Load Unpacked)

### Google Chrome / Microsoft Edge
1. เปิดเบราว์เซอร์แล้วไปที่ `chrome://extensions` (หรือ `edge://extensions` สำหรับ Edge)
2. เปิดสวิตช์ **Developer mode (โหมดนักพัฒนาซอฟต์แวร์)** ที่มุมขวาบน
3. กดปุ่ม **Load unpacked (โหลดส่วนขยายที่ไม่ได้แพ็ค)**
4. เลือกโฟลเดอร์โปรเจกต์:
   `MS_Team_HiddenControl`
5. ปักหมุดไอคอน **MS Teams Hidden Control** ไว้ที่แถบด้านบนของเบราว์เซอร์เพื่อเรียกใช้งานสะดวก

> **หมายเหตุ**: หากเปิดหน้า MS Teams ค้างไว้ก่อนติดตั้ง Extension กรุณากดรีเฟรช (`F5`) หน้า Teams 1 ครั้งเพื่อให้ Content Script เริ่มทำงาน

---

## คีย์ลัด (Keyboard Shortcuts)

- `Alt + Shift + H` : สลับเปิด/ปิดการซ่อนแถบทั้งหมดที่เลือกไว้
- `Alt + Shift + M` : สลับซ่อน/แสดงเฉพาะ **Meeting Control Bar**

สามารถปรับแต่งคีย์ลัดเพิ่มเติมได้ที่หน้า `chrome://extensions/shortcuts`

---

## เว็บไซต์ที่รองรับ
- `https://teams.microsoft.com/*`
- `https://teams.cloud.microsoft/*`
- `https://teams.live.com/*`
