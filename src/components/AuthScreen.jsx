import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "../supabase";

function evaluatePassword(pw, email) {
  const rules = {
    length: pw.length >= 8,
    lower: /[a-z]/.test(pw),
    upper: /[A-Z]/.test(pw),
    number: /\d/.test(pw),
    special: /[^A-Za-z0-9]/.test(pw),
    nospace: !/\s/.test(pw),
    notEmailPart: email
      ? !pw.toLowerCase().includes((email.split("@")[0] || "").toLowerCase())
      : true,
  };

  const passed = Object.values(rules).filter(Boolean).length;

  let strength = "weak";
  if (passed >= 5 && rules.length) strength = "medium";
  if (passed >= 7) strength = "strong";

  return { strength, rules };
}

export default function AuthScreen() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);

  const passwordEval = useMemo(() => evaluatePassword(password, email), [password, email]);
  const { strength, rules } = passwordEval;

  // LOGIN
  const handleLogin = async (e) => {
    e.preventDefault();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      if (error.message.includes("Email not confirmed") || error.message.includes("confirm")) {
        alert("Please confirm the email first.");
      } else {
        alert("Email and password are wrong.");
      }
    } else {
      alert("Successful login.");
      console.log("User logged in:", data.user);
    }
  };

  // SIGNUP
  const handleSignup = async (e) => {
    e.preventDefault();

    // Block signup if password is not strong
    if (strength !== "strong") {
      setPasswordTouched(true);
      alert("Password is weak. Please meet all checks to make it strong.");
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });

    if (error) {
      if (error.message.includes("User already registered") || error.message.includes("already exists")) {
        alert("Already exists");
      } else {
        alert("Email and password are wrong.");
      }
      return;
    }

    if (data.user) {
      if (data.user.identities && data.user.identities.length === 0) {
        alert("Already exists");
        return;
      }
      alert("Successfully signed up, please check your email.");
      console.log("User signed up:", data.user);
    }
  };

  const strengthLabel =
    strength === "strong" ? "Strong" : strength === "medium" ? "Medium" : "Weak";

  const strengthWidth =
    strength === "strong" ? "w-full" : strength === "medium" ? "w-2/3" : "w-1/3";

  const strengthColor =
    strength === "strong"
      ? "bg-green-600"
      : strength === "medium"
      ? "bg-yellow-500"
      : "bg-red-500";

  const Rule = ({ ok, children }) => (
    <li className={`text-sm ${ok ? "text-green-700" : "text-red-600"} flex items-center gap-2`}>
      <span className={`inline-block h-2 w-2 rounded-full ${ok ? "bg-green-600" : "bg-red-500"}`} />
      {children}
    </li>
  );

 return (
  <div className="flex items-center justify-center h-screen bg-white px-4">
    <div className="w-full max-w-3xl rounded-lg shadow-lg overflow-hidden bg-white border border-gray-200">
      {/* Auth Card */}
      <div className="flex flex-col md:flex-row h-[500px]">
        {/* Left: Login / Sign Up */}
        <div
          className="w-full md:w-1/2 p-8 flex flex-col justify-center h-full"
          style={{ color: "rgb(33, 50, 87)" }}
        >
          <AnimatePresence mode="wait">
            {isLogin ? (
              // ================== LOGIN ==================
              <motion.div
                key="login"
                initial={{ opacity: 0, x: -50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 50 }}
                transition={{ duration: 0.4 }}
              >
                <h2
                  className="text-3xl font-bold mb-4"
                  style={{ color: "rgb(33, 50, 87)" }}
                >
                  Login
                </h2>
                <p className="text-gray-600 mb-6">Sign in to your account</p>
                <form className="space-y-4" onSubmit={handleLogin}>
                  <input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    style={{ color: "rgb(33, 50, 87)" }}
                    required
                  />
                  <input
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    style={{ color: "rgb(33, 50, 87)" }}
                    required
                  />

                  {/* ✅ Login button added */}
                  <button
                    type="submit"
                    className="w-full py-2 text-white rounded-lg font-semibold transition hover:opacity-90"
                    style={{ backgroundColor: "rgb(33, 50, 87)" }}
                  >
                    Login
                  </button>
                </form>
              </motion.div>
            ): (
                // ================== SIGNUP ==================
                <motion.div
                  key="signup"
                  initial={{ opacity: 0, x: 50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -50 }}
                  transition={{ duration: 0.4 }}
                >
                  <h2 className="text-3xl font-bold mb-4" style={{ color: 'rgb(33, 50, 87)' }}>Sign Up</h2>
                  <p className="text-gray-600 mb-6">Create a new account</p>
                  <form className="space-y-4" onSubmit={handleSignup}>
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      style={{ color: 'rgb(33, 50, 87)' }}
                      required
                    />
                    <input
                      type="email"
                      placeholder="Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      style={{ color: 'rgb(33, 50, 87)' }}
                      required
                    />
                    <div>
                      <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onBlur={() => setPasswordTouched(true)}
                        className={`w-full px-4 py-2 border rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                          passwordTouched && strength === "weak" ? "border-red-500" : "border-gray-300"
                        }`}
                        style={{ color: 'rgb(33, 50, 87)' }}
                        required
                      />
                      {/* Strength meter */}
                      {password.length > 0 && (
                        <div className="mt-2">
                          <div className="h-2 w-full rounded bg-gray-200 overflow-hidden">
                            <div className={`h-2 ${strengthWidth} ${strengthColor} transition-all`} />
                          </div>
                          <div className="mt-1 text-xs">
                            <span className={`font-semibold ${strength === "weak" ? "text-red-600" : strength === "medium" ? "text-yellow-600" : "text-green-700"}`}>
                              {strengthLabel}
                            </span>
                          </div>
                        </div>
                      )}
                      {/* Helper / error text */}
                      {passwordTouched && strength !== "strong" && (
                        <div className="mt-2 text-sm">
                          <p className="text-red-600 font-medium">Password is weak — make it stronger by meeting these checks:</p>
                          <ul className="mt-1 grid grid-cols-1 gap-1">
                            <Rule ok={rules.length}>At least 8 characters</Rule>
                            <Rule ok={rules.upper}>At least 1 uppercase letter</Rule>
                            <Rule ok={rules.number}>At least 1 number</Rule>
                            <Rule ok={rules.special}>At least 1 special character</Rule>
                          </ul>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2 text-white rounded-lg font-semibold transition hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: 'rgb(33, 50, 87)' }}
                      disabled={strength !== "strong"}
                      aria-disabled={strength !== "strong"}
                    >
                      Register
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right: Info Panel */}
          <div className="w-full md:w-1/2 flex flex-col items-center justify-center text-center p-8 text-white h-full" style={{ backgroundColor: 'rgb(33, 50, 87)' }}>
            <motion.div
              key={isLogin ? "loginInfo" : "signupInfo"}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
            >
              <h2 className="text-3xl font-bold mb-4 text-white">
                {isLogin ? "Sign up" : "Welcome back!"}
              </h2>
              <p className="mb-6 text-sm text-gray-300">
                {isLogin
                  ? "Click 'Register Now!' to create a new account and access the full dashboard preview."
                  : "Already have an account? Click 'Login Now!' to sign in."}
              </p>
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="px-6 py-2 border border-white rounded-lg hover:bg-white transition font-semibold"
                style={{ color: 'white' }}
                onMouseEnter={(e) => (e.target.style.color = 'rgb(33, 50, 87)')}
                onMouseLeave={(e) => (e.target.style.color = 'white')}
              >
                {isLogin ? "Register Now!" : "Login Now!"}
              </button>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
