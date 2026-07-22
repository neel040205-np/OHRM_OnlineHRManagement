import React, { useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { jwtDecode } from "jwt-decode";

import config from '../config';

const Login = () => {
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        role: 'HR' // Default role
    });
    const navigate = useNavigate();
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const { email, password } = formData;

    const onChange = e => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        if (error) setError('');
    };

    const onSubmit = async e => {
        e.preventDefault();
        setError('');
        setIsLoading(true);
        try {
            const res = await axios.post(`${config.API_URL}/api/auth/login`, formData);
            const { token } = res.data;
            localStorage.setItem('token', token);

            const decoded = jwtDecode(token);
            const role = decoded.user.role;

            if (role === 'HR') {
                navigate('/dashboard-hr');
            } else if (role === 'Employee') {
                navigate('/dashboard-employee');
            }
        } catch (err) {
            setError(err.response?.data?.msg || 'Login Failed');
            setIsLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-100">
            <div className="px-8 py-6 mt-4 text-left bg-white shadow-lg w-96 rounded-lg">
                <div className="flex justify-center mb-4">
                    <img src="/logo.png" alt="OHRM Logo" className="h-16 w-auto" />
                </div>
                <h3 className="text-2xl font-bold text-center mb-4">Login to OHRM</h3>

                <div className="flex justify-center mb-6">
                    <button
                        type="button"
                        disabled={isLoading}
                        className={`px-4 py-2 font-semibold rounded-l-lg ${formData.role === 'HR' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'} ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                        onClick={() => setFormData({ ...formData, role: 'HR' })}
                    >
                        HR
                    </button>
                    <button
                        type="button"
                        disabled={isLoading}
                        className={`px-4 py-2 font-semibold rounded-r-lg ${formData.role === 'Employee' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'} ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                        onClick={() => setFormData({ ...formData, role: 'Employee' })}
                    >
                        Employee
                    </button>
                </div>

                <form onSubmit={onSubmit}>
                    <div className="mt-4">
                        <div>
                            <label className="block text-gray-700" htmlFor="email">Email</label>
                            <input
                                type="email"
                                placeholder="Email"
                                name="email"
                                value={email}
                                onChange={onChange}
                                disabled={isLoading}
                                className={`w-full px-4 py-2 mt-2 border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600 ${isLoading ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
                                required
                            />
                        </div>
                        <div className="mt-4">
                            <label className="block text-gray-700">Password</label>
                            <div className="relative mt-2">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    placeholder="Password"
                                    name="password"
                                    value={password}
                                    onChange={onChange}
                                    disabled={isLoading}
                                    className={`w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-1 focus:ring-blue-600 pr-10 ${isLoading ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    disabled={isLoading}
                                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 focus:outline-none disabled:opacity-50"
                                >
                                    {showPassword ? (
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                                        </svg>
                                    ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                        </div>
                        {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
                        <div className="flex items-center justify-between mt-4">
                            <Link to="/forgot-password" className={`text-sm text-blue-600 hover:underline ${isLoading ? 'pointer-events-none opacity-50' : ''}`}>Forgot Password?</Link>
                        </div>
                        <div className="flex items-baseline justify-between">
                            <button
                                type="submit"
                                disabled={isLoading}
                                className={`px-6 py-2 mt-4 text-white bg-blue-600 rounded-lg hover:bg-blue-900 w-full flex items-center justify-center space-x-2 ${isLoading ? 'opacity-50 cursor-not-allowed bg-blue-400 hover:bg-blue-400' : ''}`}
                            >
                                {isLoading ? (
                                    <>
                                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        <span>Logging in as {formData.role}...</span>
                                    </>
                                ) : (
                                    <span>Login as {formData.role}</span>
                                )}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default Login;
