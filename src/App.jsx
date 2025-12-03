import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import Register from './pages/Register'
import Landing from './pages/Landing'
import Portal from './pages/admin/Portal'
import { AuthProvider } from './providers/AuthProvider'
import UserEntries from './pages/admin/UserEntries'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/signup" replace />} />

            <Route path="/signup" element={<Register />} />
            <Route path="/SmartDiary" element={<Landing />} />

            <Route path="/portal" element={<Portal />} />
            <Route path="/entries" element={<UserEntries />} />
          
          </Routes>
        </BrowserRouter>
      </AuthProvider>
  )
}

export default App