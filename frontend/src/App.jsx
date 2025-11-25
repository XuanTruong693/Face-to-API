import { useState, useEffect, useRef } from 'react'
import * as faceapi from 'face-api.js'
import './App.css'

function App() {
  const [modelsLoaded, setModelsLoaded] = useState(false)
  const [loadingError, setLoadingError] = useState(null)
  const [studentId, setStudentId] = useState('')
  const [cardImage, setCardImage] = useState(null)
  const [isCameraOn, setIsCameraOn] = useState(false)
  const [capturedImage, setCapturedImage] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  
  const videoRef = useRef(null)
  const canvasRef = useRef(null)

  // Load face-api.js models
  useEffect(() => {
    const loadModels = async () => {
      // Thử load từ CDN thay vì local
      const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model'
      try {
        console.log('Bắt đầu tải models từ:', MODEL_URL)
        
        await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL)
        console.log('✓ Loaded tinyFaceDetector')
        
        await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL)
        console.log('✓ Loaded faceLandmark68Net')
        
        await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
        console.log('✓ Loaded faceRecognitionNet')
        
        setModelsLoaded(true)
        console.log('✓ Tất cả models đã tải thành công!')
      } catch (err) {
        console.error('❌ Lỗi khi tải models:', err)
        setLoadingError(err.message)
      }
    }
    loadModels()
  }, [])

  // Start camera
  const startCamera = async () => {
    try {
      console.log('Đang yêu cầu quyền truy cập camera...')
      
      // Set state trước để video element được render
      setIsCameraOn(true)
      
      // Đợi một chút để DOM update
      await new Promise(resolve => setTimeout(resolve, 100))
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480 } 
      })
      console.log('✓ Đã có quyền camera, stream:', stream)
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        console.log('✓ Camera đã bật thành công')
      } else {
        console.error('❌ videoRef.current vẫn null sau khi set state')
        setIsCameraOn(false)
      }
    } catch (err) {
      console.error('❌ Lỗi khi truy cập camera:', err)
      setIsCameraOn(false)
      alert('Không thể truy cập camera: ' + err.message)
    }
  }

  // Stop camera
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks()
      tracks.forEach(track => track.stop())
      setIsCameraOn(false)
    }
  }

  // Capture image from camera
  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current
      const video = videoRef.current
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext('2d')
      ctx.drawImage(video, 0, 0)
      const imageData = canvas.toDataURL('image/png')
      setCapturedImage(imageData)
      stopCamera()
    }
  }

  // Handle card image upload
  const handleCardUpload = (e) => {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        setCardImage(event.target.result)
      }
      reader.readAsDataURL(file)
    }
  }

  // Compare faces
  const compareFaces = async () => {
    if (!cardImage || !capturedImage) {
      alert('Vui lòng upload ảnh thẻ và chụp ảnh khuôn mặt')
      return
    }

    if (!studentId) {
      alert('Vui lòng nhập mã sinh viên')
      return
    }

    setLoading(true)
    setResult(null)

    try {
      // Load images
      const cardImg = await faceapi.fetchImage(cardImage)
      const faceImg = await faceapi.fetchImage(capturedImage)

      // Detect faces
      const cardDetection = await faceapi
        .detectSingleFace(cardImg, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor()

      const faceDetection = await faceapi
        .detectSingleFace(faceImg, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor()

      if (!cardDetection) {
        alert('Không tìm thấy khuôn mặt trong ảnh thẻ')
        setLoading(false)
        return
      }

      if (!faceDetection) {
        alert('Không tìm thấy khuôn mặt trong ảnh chụp')
        setLoading(false)
        return
      }

      // Calculate distance (Euclidean distance)
      const distance = faceapi.euclideanDistance(
        cardDetection.descriptor,
        faceDetection.descriptor
      )

      // Distance < 0.6 means similar faces
      const threshold = 0.6
      const match = distance < threshold
      const similarity = Math.max(0, (1 - distance) * 100)

      // Send result to backend
      await fetch('http://localhost:4000/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          match,
          distance,
          similarity,
          cardImageBase64: cardImage,
          faceImageBase64: capturedImage
        })
      })

      setResult({
        match,
        distance: distance.toFixed(4),
        similarity: similarity.toFixed(2)
      })

    } catch (err) {
      console.error('Error comparing faces:', err)
      alert('Lỗi khi so sánh khuôn mặt: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  // Reset
  const reset = () => {
    setStudentId('')
    setCardImage(null)
    setCapturedImage(null)
    setResult(null)
    stopCamera()
  }

  return (
    <div className="App">
      <h1>🎓 Hệ thống xác thực khuôn mặt sinh viên</h1>
      
      {loadingError ? (
        <div className="error">
          <h2>❌ Lỗi tải AI Models</h2>
          <p>{loadingError}</p>
          <p>Vui lòng kiểm tra Console (F12) để xem chi tiết lỗi</p>
          <button onClick={() => window.location.reload()}>🔄 Tải lại trang</button>
        </div>
      ) : !modelsLoaded ? (
        <div className="loading">
          <div className="spinner"></div>
          <p>⏳ Đang tải AI models... Vui lòng đợi</p>
          <p style={{ fontSize: '14px', color: '#666' }}>Lần đầu có thể mất 10-30 giây...</p>
        </div>
      ) : (
        <div className="container">
          
          {/* BƯỚC 1: Nhập mã sinh viên */}
          <div className="section">
            <div className="step-header">
              <span className="step-number">1</span>
              <label>Nhập mã sinh viên</label>
            </div>
            <input 
              type="text" 
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="Ví dụ: SV001, 20211234..."
              disabled={!!capturedImage}
            />
          </div>

          {/* BƯỚC 2: Chụp ảnh khuôn mặt */}
          <div className="section">
            <div className="step-header">
              <span className="step-number">2</span>
              <label>Chụp ảnh khuôn mặt của bạn</label>
            </div>
            
            {/* Video element luôn render nhưng ẩn khi không dùng */}
            <div style={{ display: isCameraOn ? 'block' : 'none' }}>
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline
                style={{ width: '100%', maxWidth: '640px', borderRadius: '8px' }}
              />
              <div style={{ marginTop: '10px' }}>
                <button onClick={captureImage}>✔️ Chụp ảnh</button>
                <button onClick={stopCamera} style={{ marginLeft: '10px' }}>❌ Hủy</button>
              </div>
            </div>
            
            {!capturedImage && !isCameraOn && (
              <button onClick={startCamera} disabled={!studentId}>
                📸 Bật Camera để chụp
              </button>
            )}

            {capturedImage && (
              <div>
                <img src={capturedImage} alt="Ảnh khuôn mặt" style={{ maxWidth: '300px' }} />
                <div style={{ marginTop: '10px' }}>
                  <button onClick={() => {
                    setCapturedImage(null)
                    startCamera()
                  }}>🔄 Chụp lại</button>
                </div>
              </div>
            )}

            <canvas ref={canvasRef} style={{ display: 'none' }} />
          </div>

          {/* BƯỚC 3: Upload thẻ sinh viên */}
          {capturedImage && (
            <div className="section">
              <div className="step-header">
                <span className="step-number">3</span>
                <label>Upload ảnh thẻ sinh viên</label>
              </div>
              <input type="file" accept="image/*" onChange={handleCardUpload} />
              {cardImage && (
                <div style={{ marginTop: '15px' }}>
                  <img src={cardImage} alt="Thẻ sinh viên" style={{ maxWidth: '300px' }} />
                </div>
              )}
            </div>
          )}

          {/* Tự động so sánh khi có đủ dữ liệu */}
          {capturedImage && cardImage && !result && !loading && (
            <div className="section">
              <button 
                onClick={compareFaces} 
                className="compare-btn"
              >
                🔍 So sánh khuôn mặt ngay
              </button>
            </div>
          )}

          {/* Hiển thị loading */}
          {loading && (
            <div className="section">
              <div className="loading">⏳ Đang xử lý và so sánh khuôn mặt...</div>
            </div>
          )}

          {/* Kết quả */}
          {result && (
            <div className={`result ${result.match ? 'success' : 'fail'}`}>
              <h2>{result.match ? '✅ XÁC THỰC THÀNH CÔNG' : '❌ XÁC THỰC THẤT BẠI'}</h2>
              <p><strong>Độ tương đồng:</strong> {result.similarity}%</p>
              <p><strong>Khoảng cách Euclidean:</strong> {result.distance}</p>
              {result.match ? (
                <p style={{ marginTop: '15px', fontSize: '16px' }}>
                  ✔️ Khuôn mặt khớp với thẻ sinh viên. Bạn có thể tiếp tục!
                </p>
              ) : (
                <p style={{ marginTop: '15px', fontSize: '16px' }}>
                  ⚠️ Khuôn mặt không khớp. Vui lòng thử lại hoặc liên hệ hỗ trợ.
                </p>
              )}
            </div>
          )}

          {/* Nút làm mới */}
          {(cardImage || capturedImage || result) && (
            <div className="section">
              <button onClick={reset} className="reset-btn">🔄 Làm mới và thử lại</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default App
