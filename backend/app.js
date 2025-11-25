// backend/app.js
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const upload = multer({
  dest: path.join(__dirname, 'uploads'),
});

// API: Nhận kết quả face recognition từ frontend và lưu vào DB
app.post('/api/verify', async (req, res) => {
  try {
    const { studentId, match, distance, similarity, cardImageBase64, faceImageBase64 } = req.body;

    if (!studentId) {
      return res.status(400).json({
        success: false,
        error: 'Thiếu thông tin sinh viên'
      });
    }

    // Lưu ảnh nếu cần
    let cardPath = null;
    let facePath = null;

    if (cardImageBase64) {
      const cardBuffer = Buffer.from(
        cardImageBase64.replace(/^data:image\/\w+;base64,/, ''),
        'base64'
      );
      cardPath = path.join(__dirname, 'uploads', `card_${studentId}_${Date.now()}.png`);
      require('fs').writeFileSync(cardPath, cardBuffer);
    }

    if (faceImageBase64) {
      const faceBuffer = Buffer.from(
        faceImageBase64.replace(/^data:image\/\w+;base64,/, ''),
        'base64'
      );
      facePath = path.join(__dirname, 'uploads', `face_${studentId}_${Date.now()}.png`);
      require('fs').writeFileSync(faceBuffer, faceBuffer);
    }

    // Lưu kết quả vào database
    if (match) {
      await db.execute(
        `INSERT INTO face_matches
        (student_id, card_path, face_path, distance, similarity, matched)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [studentId, cardPath, facePath, distance || 0, similarity || 0, match ? 1 : 0]
      );
    }

    return res.json({
      success: true,
      message: 'Đã lưu kết quả xác thực',
      data: { studentId, match }
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      error: 'Lỗi xử lý dữ liệu: ' + err.message
    });
  }
});

const PORT = 4000;
app.listen(PORT, () => {
  console.log(`Backend chạy port ${PORT}`);
});

