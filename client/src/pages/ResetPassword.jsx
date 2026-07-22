import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link, useNavigate, useLocation } from 'react-router-dom';

import config from '../config';

const ResetPassword = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (location.state && location.state.email) {
            setEmail(location.state.email);
        }
    }, [location.state]);

    const onSubmit = async (e) => {
        e.preventDefault();
        setMessage('');
        setError('');

        if (password !== confirmPassword) {
            setError("Passwords don't match");
            return;
        }

        setIsLoading(true);
        try {
            await axios.post(`${config.API_URL}/api/auth/reset-password`, { email, otp, password });
            setMessage('Password reset successful. Redirecting to login...');
            setTimeout(() => {
                navigate('/');
            }, 3000);
        } catch (err) {
            setError(err.response?.data?.msg || 'Something went wrong');
            setIsLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-100">
            <div className="w-full max-w-md p-8 bg-white rounded shadow-md">
                <h2 className="mb-6 text-2xl font-bold text-center">Reset Password</h2>
                {message && <p className="p-3 mb-4 text-green-700 bg-green-100 rounded">{message}</p>}
                {error && <p className="p-3 mb-4 text-red-700 bg-red-100 rounded">{error}</p>}
                <form onSubmit={onSubmit}>
                    <div className="mb-4">
                        <label htmlFor="email" className="block mb-2 text-sm font-bold text-gray-700">
                            Email Address
                        </label>
                        <input
                            type="email"
                            id="email"
                            disabled={isLoading}
                            className={`w-full px-3 py-2 leading-tight text-gray-700 border rounded shadow appearance-none focus:outline-none focus:shadow-outline ${isLoading ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); setError(''); }}
                            required
                        />
                    </div>
                    <div className="mb-4">
                        <label htmlFor="otp" className="block mb-2 text-sm font-bold text-gray-700">
                            OTP Code
                        </label>
                        <input
                            type="text"
                            id="otp"
                            disabled={isLoading}
                            className={`w-full px-3 py-2 leading-tight text-gray-700 border rounded shadow appearance-none focus:outline-none focus:shadow-outline ${isLoading ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
                            value={otp}
                            onChange={(e) => { setOtp(e.target.value); setError(''); }}
                            required
                        />
                    </div>
                    <div className="mb-4">
                        <label htmlFor="password" className="block mb-2 text-sm font-bold text-gray-700">
                            New Password
                        </label>
                        <input
                            type="password"
                            id="password"
                            disabled={isLoading}
                            className={`w-full px-3 py-2 leading-tight text-gray-700 border rounded shadow appearance-none focus:outline-none focus:shadow-outline ${isLoading ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
                            value={password}
                            onChange={(e) => { setPassword(e.target.value); setError(''); }}
                            required
                            minLength="6"
                        />
                    </div>
                    <div className="mb-6">
                        <label htmlFor="confirmPassword" className="block mb-2 text-sm font-bold text-gray-700">
                            Confirm New Password
                        </label>
                        <input
                            type="password"
                            id="confirmPassword"
                            disabled={isLoading}
                            className={`w-full px-3 py-2 leading-tight text-gray-700 border rounded shadow appearance-none focus:outline-none focus:shadow-outline ${isLoading ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
                            value={confirmPassword}
                            onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                            required
                            minLength="6"
                        />
                    </div>
                    <div className="mb-6 text-center">
                        <button
                            type="submit"
                            disabled={isLoading}
                            className={`w-full px-4 py-2 font-bold text-white bg-blue-500 rounded hover:bg-blue-700 focus:outline-none focus:shadow-outline flex items-center justify-center space-x-2 ${isLoading ? 'opacity-50 cursor-not-allowed bg-blue-400 hover:bg-blue-400' : ''}`}
                        >
                            {isLoading ? (
                                <>
                                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    <span>Resetting Password...</span>
                                </>
                            ) : (
                                <span>Reset Password</span>
                            )}
                        </button>
                    </div>

                    {error && (
                        <div className="text-center">
                            <button
                                type="button"
                                disabled={isLoading}
                                onClick={async () => {
                                    setMessage('');
                                    setError('');
                                    setIsLoading(true);
                                    try {
                                        await axios.post(`${config.API_URL}/api/auth/forgot-password`, { email });
                                        setMessage('A new OTP has been sent to your email.');
                                    } catch (err) {
                                        setError(err.response?.data?.msg || 'Failed to resend OTP.');
                                    } finally {
                                        setIsLoading(false);
                                    }
                                }}
                                className="text-sm text-blue-500 hover:text-blue-800 focus:outline-none disabled:opacity-50 disabled:pointer-events-none"
                            >
                                Resend OTP
                            </button>
                        </div>
                    )}
                </form>
            </div>
        </div>
    );
};

export default ResetPassword;
