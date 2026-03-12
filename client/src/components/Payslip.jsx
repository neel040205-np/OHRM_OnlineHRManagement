import React, { useRef, useState, useEffect } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import axios from 'axios';
import config from '../config';

const Payslip = ({ payroll, employee, onClose, autoEmail = false, isEmployeeView = true }) => {
    const payslipRef = useRef(null);
    const [isSending, setIsSending] = useState(false);
    const [message, setMessage] = useState('');
    const [isAutoSending, setIsAutoSending] = useState(autoEmail); // To track if we are in auto mode

    useEffect(() => {
        if (autoEmail && payroll && employee) {
            handleSendEmail();
        }
    }, [autoEmail, payroll, employee]);

    if (!payroll || !employee) return null;

    const handlePrint = () => {
        window.print();
    };

    const handleSendEmail = async () => {
        if (!payslipRef.current) return;
        setIsSending(true);
        setMessage('');

        try {
            // 1. Capture the DOM element as an image
            const canvas = await html2canvas(payslipRef.current, {
                scale: 2, // Higher scale for better resolution
                useCORS: true,
                logging: false
            });
            const imgData = canvas.toDataURL('image/png');

            // 2. Create PDF (A4 size)
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);

            // 3. Convert PDF to Base64 String
            // We use standard base64 string without data URI prefix for the backend
            const pdfBase64 = pdf.output('datauristring').split(',')[1];
            
            // 4. Send to Backend
            const token = localStorage.getItem('token');
            const res = await axios.post(`${config.API_URL}/api/payroll/send-payslip-email`, {
                email: employee.email,
                pdfBase64: pdfBase64,
                monthYear: payroll.payMonth || new Date().toLocaleString('default', { month: 'long', year: 'numeric' })
            }, {
                headers: { 'x-auth-token': token }
            });

            setMessage(res.data.msg || 'Email sent successfully!');
            setTimeout(() => {
                setMessage('');
                onClose();
            }, 2000);

        } catch (error) {
            console.error('Error generating or sending PDF:', error);
            setMessage(error.response?.data?.msg || 'Failed to send email. Please try again.');
            // Don't auto-close on error so HR can see it
        } finally {
            setIsSending(false);
            if(autoEmail) setIsAutoSending(false); // Stop showing the loading overlay
        }
    };

    return (
        <div className={`fixed inset-0 bg-black flex items-center justify-center z-50 overflow-y-auto print:static print:bg-white print:overflow-visible ${isAutoSending ? 'bg-opacity-80' : 'bg-opacity-50'}`}>
            
            {/* Loading Overlay built specifically for autoEmail rendering invisibly */}
            {isAutoSending && (
                 <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900 bg-opacity-75 text-white z-50 rounded-lg">
                    <svg className="animate-spin mb-4 h-12 w-12 text-indigo-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <h2 className="text-2xl font-bold">Generating & Sending Payslip...</h2>
                    <p className="mt-2 text-gray-300">Please wait while the PDF is created and emailed.</p>
                 </div>
            )}

            <div className={`flex flex-col items-center w-full my-8 print:m-0 ${isAutoSending ? 'opacity-0 pointer-events-none absolute z-[-1]' : 'opacity-100'}`}>
                {message && (
                    <div className={`mb-4 p-4 rounded text-white print:hidden ${message.includes('success') ? 'bg-green-500' : 'bg-red-500'}`}>
                        {message}
                    </div>
                )}
                
                {/* PDF Generation Target Container */}
                <div 
                    ref={payslipRef}
                    className="bg-white p-8 sm:p-12 shadow-xl max-w-4xl w-full mx-auto payslip-container print:shadow-none print:w-[210mm] print:h-[297mm] print:p-0"
                >

                    {/* Header */}
                    <div className="text-center border-b-2 border-gray-800 pb-4 mb-6">
                        <h1 className="text-3xl font-bold text-gray-800 uppercase tracking-wide">OHRM Solutions</h1>
                        <p className="text-gray-600">123 Corporate Park, Tech City, Gujarat, India - 380001</p>
                        <p className="text-gray-600">Email: contact@ohrm.com | Phone: +91 98765 43210</p>
                    </div>

                    <div className="text-center mb-6">
                        <h2 className="text-xl font-bold uppercase underline">Payslip for {payroll.payMonth || new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}</h2>
                        <p className="text-sm text-gray-500">Generated on: {new Date().toLocaleDateString()}</p>
                    </div>

                    {/* Employee Details */}
                    <div className="grid grid-cols-2 gap-6 mb-6">
                        <div>
                            <p><span className="font-bold">Employee Name:</span> {employee.name}</p>
                            <p><span className="font-bold">Employee ID:</span> {employee._id.slice(-6).toUpperCase()}</p>
                            <p><span className="font-bold">Role:</span> {employee.role || 'Employee'}</p>
                        </div>
                        <div className="text-right">
                            <p><span className="font-bold">Bank Name:</span> HDFC Bank</p>
                            <p><span className="font-bold">Account No:</span> XXXXXX1234</p>
                            <p><span className="font-bold">PAN:</span> ABCDE1234F</p>
                        </div>
                    </div>

                    {/* Salary Table */}
                    <div className="mb-6">
                        <table className="w-full border-collapse border border-gray-400">
                            <thead>
                                <tr className="bg-gray-200 text-gray-800">
                                    <th className="border border-gray-400 p-2 text-left w-1/2">Earnings</th>
                                    <th className="border border-gray-400 p-2 text-right w-1/2">Amount (₹)</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td className="border border-gray-400 p-2">Basic Salary</td>
                                    <td className="border border-gray-400 p-2 text-right text-gray-800">{payroll.salary - 4000}</td>
                                </tr>
                                <tr>
                                    <td className="border border-gray-400 p-2">HRA (House Rent Allowance)</td>
                                    <td className="border border-gray-400 p-2 text-right text-gray-800">4000</td>
                                </tr>
                                <tr>
                                    <td className="border border-gray-400 p-2">Special Allowance</td>
                                    <td className="border border-gray-400 p-2 text-right text-gray-800">0</td>
                                </tr>
                                <tr className="bg-gray-100 font-bold">
                                    <td className="border border-gray-400 p-2 text-gray-800">Total Earnings</td>
                                    <td className="border border-gray-400 p-2 text-right text-gray-800">{payroll.salary}</td>
                                </tr>
                            </tbody>
                        </table>

                        <table className="w-full border-collapse border border-gray-400 mt-[-1px]">
                            <thead>
                                <tr className="bg-gray-200 text-gray-800">
                                    <th className="border border-gray-400 p-2 text-left w-1/2">Deductions</th>
                                    <th className="border border-gray-400 p-2 text-right w-1/2">Amount (₹)</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td className="border border-gray-400 p-2">Leave Deductions ({payroll.attendanceDays ? 'Unpaid Days' : 'LWP'})</td>
                                    <td className="border border-gray-400 p-2 text-right text-red-600 font-medium">{payroll.deductions}</td>
                                </tr>
                                <tr>
                                    <td className="border border-gray-400 p-2">Prof. Tax</td>
                                    <td className="border border-gray-400 p-2 text-right text-gray-800">0</td>
                                </tr>
                                <tr className="bg-gray-100 font-bold">
                                    <td className="border border-gray-400 p-2 text-gray-800">Total Deductions</td>
                                    <td className="border border-gray-400 p-2 text-right text-red-600 font-bold">{payroll.deductions}</td>
                                </tr>
                            </tbody>
                        </table>

                        <table className="w-full border-collapse border border-gray-400 mt-4">
                            <tbody>
                                <tr className="bg-blue-50 font-bold text-lg text-gray-800">
                                    <td className="border border-gray-400 p-3">Net Salary Payable</td>
                                    <td className="border border-gray-400 p-3 text-right">₹{payroll.netSalary}</td>
                                </tr>
                            </tbody>
                        </table>

                        <p className="mt-2 text-sm italic text-gray-700">Amount in words: {convertNumberToWords(Math.round(payroll.netSalary))} Rupees Only</p>
                    </div>

                    {/* Footer / Signatures */}
                    <div className="flex justify-between items-end mt-16 print:mt-24">
                        <div className="text-center">
                            <div className="border-t border-gray-400 w-40 mx-auto"></div>
                            <p className="font-bold mt-2 text-gray-800">Employee Signature</p>
                        </div>
                        <div className="text-center">
                            <div className="w-24 h-24 border-2 border-dashed border-gray-300 rounded-full flex items-center justify-center mx-auto mb-2 text-gray-400 font-bold rotate-[-15deg]">
                                COMPANY STAMP
                            </div>
                            <div className="border-t border-gray-400 w-40 mx-auto"></div>
                            <p className="font-bold mt-2 text-gray-800">Authorized Signatory</p>
                        </div>
                    </div>

                    <div className="mt-8 text-center text-xs text-gray-500 print:hidden">
                        <p>This is a computer-generated document and does not require a physical signature.</p>
                    </div>
                </div>

                {/* Actions */}
                <div className="mt-6 flex justify-end space-x-4 w-full max-w-4xl print:hidden sticky bottom-0 bg-gray-100 p-4 shadow-t">
                    <button
                        onClick={onClose}
                        className="px-6 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 font-semibold"
                        disabled={isSending}
                    >
                        Close
                    </button>
                    {/* The manual Send to Email button should only be available if we are NOT in autoEmail mode AND we are NOT in the employee view (meaning, only HR can see it if they open it manually) */}
                    {!isEmployeeView && !autoEmail && (
                        <button
                            onClick={handleSendEmail}
                            className={`px-6 py-2 text-white rounded font-semibold flex items-center ${isSending ? 'bg-indigo-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'}`}
                            disabled={isSending}
                        >
                            {isSending ? (
                                <>
                                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Sending...
                                </>
                            ) : 'Send to Email'}
                        </button>
                    )}
                    <button
                        onClick={handlePrint}
                        className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 font-bold"
                        disabled={isSending}
                    >
                        Print PDF
                    </button>
                </div>

            </div>
            
            <style>{`
                @page {
                    size: A4;
                    margin: 0; /* Reset margins here, use padding in container */
                }
                @media print {
                    html, body {
                        width: 210mm;
                        height: 297mm;
                        margin: 0;
                        padding: 0;
                        overflow: hidden; /* Crucial to prevent extra pages */
                    }
                    body * {
                        visibility: hidden;
                    }
                    .payslip-container, .payslip-container * {
                        visibility: visible;
                    }
                    .payslip-container {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 210mm;
                        height: 297mm;
                        padding: 10mm; /* Add safe margin here */
                        box-sizing: border-box;
                        page-break-after: avoid;
                        page-break-before: avoid;
                        page-break-inside: avoid;
                        overflow: hidden;
                        /* Optional scale if it still overflows slightly:
                        transform: scale(0.95); 
                        transform-origin: top left;
                        */
                    }
                    .print\\:hidden { /* Double escaping backslash for string */
                        display: none !important;
                    }
                }
            `}</style>
        </div>
    );
};

// Helper to convert number to words (Simplified version)
function convertNumberToWords(amount) {
    // Basic implementation or placeholder
    return amount + "";
}

export default Payslip;

