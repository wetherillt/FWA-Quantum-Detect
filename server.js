import express from 'express'
import cors from 'cors'
import { config } from 'dotenv'

// Load environment variables from .env.local
config({ path: '.env.local' })

const app = express()
const PORT = 3001

// Middleware
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}))
app.use(express.json({ limit: '10mb' }))

// Proxy endpoint for Anthropic API
app.post('/api/anthropic', async (req, res) => {
  try {
    const apiKey = process.env.VITE_ANTHROPIC_KEY

    if (!apiKey) {
      return res.status(500).json({ error: 'API key not configured on server' })
    }

    // Forward request to Anthropic API
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(req.body),
    })

    // Handle streaming responses
    if (req.body.stream) {
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          const chunk = decoder.decode(value, { stream: true })
          res.write(chunk)
        }
        res.end()
      } catch (error) {
        console.error('Stream error:', error)
        res.end()
      }
    } else {
      // Non-streaming response
      const data = await response.json()
      res.status(response.status).json(data)
    }
  } catch (error) {
    console.error('Proxy error:', error)
    res.status(500).json({ error: 'Proxy request failed', message: error.message })
  }
})

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', port: PORT })
})

app.listen(PORT, () => {
  console.log(`🔒 Quantum proxy server running on http://localhost:${PORT}`)
  console.log(`🔑 API key loaded: ${process.env.VITE_ANTHROPIC_KEY ? 'Yes' : 'No'}`)
})
