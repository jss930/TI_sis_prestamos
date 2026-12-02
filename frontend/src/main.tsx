import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import { BrowserRouter } from 'react-router-dom'
import ProveedorTema from './components/ProveedorTema'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ProveedorTema><BrowserRouter><App /></BrowserRouter></ProveedorTema>
  </React.StrictMode>,
)
