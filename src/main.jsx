// import React from 'react'
// import ReactDOM from 'react-dom/client'
// import App from './App.jsx'
// import './index.css'
// import { AuthProvider } from './hooks/useAuth'

// ReactDOM.createRoot(document.getElementById('root')).render(
//   // <React.StrictMode>
//     <AuthProvider>
//       <App />
//     </AuthProvider>
//   // </React.StrictMode>
// )


// import React from 'react'
// import ReactDOM from 'react-dom/client'
// import App from './App.jsx'
// import './index.css'
// import { AuthProvider } from './hooks/useAuth'
// import { ThemeProvider } from './hooks/useTheme'   // 👈 ThemeProvider import

// ReactDOM.createRoot(document.getElementById('root')).render(
//   // <React.StrictMode>
//     <AuthProvider>
//       <ThemeProvider>       {/* 👈 Wrap App with ThemeProvider */}
//         <App />
//       </ThemeProvider>
//     </AuthProvider>
//   // </React.StrictMode>
// )


import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { AuthProvider } from './hooks/useAuth.jsx'; // make sure this path exists

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);
