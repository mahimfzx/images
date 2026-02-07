/**
 * FZX Hyper-Core Engine v7.0 (Ultimate Professional Edition)
 * Developed for: Mahim Bhai
 * Capabilities: Auto-Calibration, Header Injection, Multi-Pass Scanning
 * License: MIT
 */

(function(global) {
    class FZXEngine {
        constructor() {
            this.config = {
                width: 1000,
                height: 1200,
                zones: [
                    {x: 50, y: 50, w: 80, h: 100, l: "F"},
                    {x: 870, y: 50, w: 80, h: 100, l: "Z"},
                    {x: 460, y: 1060, w: 80, h: 100, l: "X"}
                ],
                signature: "<FZX_SECURE_V7>" // ডাটা ভ্যালিডেশনের জন্য সিগনেচার
            };
        }

        /**
         * [CORE 1] :: IMAGE COMPRESSOR
         * ছবিকে অপ্টিমাইজ করে ছোট স্ট্রিং এ রূপান্তর করে
         */
        async compress(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onload = (e) => {
                    const img = new Image();
                    img.src = e.target.result;
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        // অপ্টিমাইজেশন লজিক: হাই ডিটেইলস কিন্তু কম সাইজ
                        const maxDim = 120; 
                        const scale = Math.min(maxDim / img.width, maxDim / img.height);
                        canvas.width = img.width * scale;
                        canvas.height = img.height * scale;
                        
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        
                        // WebP ফরম্যাট ব্যবহার করে হাই কমপ্রেশন
                        resolve(canvas.toDataURL("image/webp", 0.7));
                    };
                    img.onerror = reject;
                };
            });
        }

        /**
         * [CORE 2] :: MATRIX GENERATOR
         * ডাটা এনক্রিপ্ট করে ক্যানভাসে ড্র করে
         */
        encode(containerId, dataString) {
            // ১. সিগনেচার ইনজেকশন (সিকিউরিটির জন্য)
            const secureData = this.config.signature + dataString;
            const binary = this._strToBin(secureData);
            
            // ২. গ্রিড ক্যালকুলেশন
            const totalPixels = binary.length;
            const usableArea = (this.config.width - 100) * (this.config.height - 100);
            
            // ডট সাইজ ক্যালকুলেশন (৪ থেকে ১০ পিক্সেলের মধ্যে সীমাবদ্ধ)
            let dotSize = Math.floor(Math.sqrt(usableArea / totalPixels)) - 1;
            if (dotSize < 4) dotSize = 4;
            if (dotSize > 10) dotSize = 10;
            
            const step = dotSize + 1; // ১ পিক্সেল গ্যাপ

            // ৩. ক্যানভাস সেটআপ
            const canvas = document.createElement('canvas');
            canvas.width = this.config.width;
            canvas.height = this.config.height;
            const ctx = canvas.getContext('2d');

            // ব্যাকগ্রাউন্ড
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // বর্ডার (স্ক্যানিং এরিয়া ডিটেকশনের জন্য)
            ctx.strokeStyle = "#000000";
            ctx.lineWidth = 10;
            ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

            // ৪. ডাটা রেন্ডারিং
            let idx = 0;
            ctx.fillStyle = "#000000";
            
            for(let y = 60; y < this.config.height - 60; y += step) {
                for(let x = 60; x < this.config.width - 60; x += step) {
                    if (idx >= binary.length) break;
                    
                    if (!this._isZone(x, y, dotSize)) {
                        if (binary[idx] === '1') {
                            ctx.fillRect(x, y, dotSize, dotSize);
                        }
                        idx++;
                    }
                }
            }

            // ৫. জোন মার্কার ড্রয়িং
            this._drawMarkers(ctx);

            // আউটপুট
            const container = document.getElementById(containerId);
            if(container) {
                container.innerHTML = "";
                const img = new Image();
                img.src = canvas.toDataURL("image/png");
                img.style.width = "100%";
                img.style.boxShadow = "0 0 15px rgba(0,0,0,0.2)";
                container.appendChild(img);
            }
        }

        /**
         * [CORE 3] :: INTELLIGENT DECODER
         * এইচটিএমএল থেকে লুপ চালানোর দরকার নেই, এই ফাংশন একাই সব করবে।
         * @param {HTMLImageElement} imgObj - স্ক্যান করার জন্য ইমেজ অবজেক্ট
         * @returns {Promise<string>} - ডিকোড করা ইমেজের সোর্স (Base64)
         */
        async scan(imgObj) {
            // ভার্চুয়াল ক্যানভাসে ইমেজ লোড
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            canvas.width = this.config.width;
            canvas.height = this.config.height;
            ctx.drawImage(imgObj, 0, 0, this.config.width, this.config.height);
            
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

            // মাল্টি-পাস স্ক্যানিং (Multi-Pass Scanning)
            // এটি ৪ থেকে ১০ পিক্সেল পর্যন্ত সব সাইজ অটোমেটিক চেক করবে
            for (let size = 10; size >= 4; size--) {
                const result = this._attemptDecode(imgData, size);
                if (result) {
                    return result; // সফল হলে সাথে সাথে রিটার্ন করবে
                }
                // প্রসেসরকে দম ফেলার সময় দেওয়া (UI ফ্রিজ হবে না)
                await new Promise(r => setTimeout(r, 10)); 
            }
            
            throw new Error("No FZX Matrix Found");
        }

        // --- INTERNAL UTILITIES (Do Not Edit) ---

        _attemptDecode(data, size) {
            let bits = "";
            const step = size + 1;
            const w = this.config.width;

            for (let y = 60; y < this.config.height - 60; y += step) {
                for (let x = 60; x < this.config.width - 60; x += step) {
                    if (!this._isZone(x, y, size)) {
                        // সেন্টার স্যাম্পলিং (সবচেয়ে নির্ভুল পদ্ধতি)
                        const centerIndex = (Math.floor(y + size/2) * w + Math.floor(x + size/2)) * 4;
                        const brightness = (data[centerIndex] + data[centerIndex+1] + data[centerIndex+2]) / 3;
                        bits += (brightness < 128) ? "1" : "0";
                    }
                }
            }

            // বাইনারি টু টেক্সট
            const text = this._binToStr(bits);
            
            // ভ্যালিডেশন চেক: সিগনেচার আছে কি না?
            if (text && text.startsWith(this.config.signature)) {
                const cleanData = text.replace(this.config.signature, "");
                // ডাবল চেক: এটা কি আসলেই ইমেজ?
                if (cleanData.includes("data:image")) {
                    return cleanData;
                }
            }
            return null;
        }

        _strToBin(str) {
            let bin = "";
            for (let i = 0; i < str.length; i++) {
                bin += str.charCodeAt(i).toString(2).padStart(8, '0');
            }
            return bin;
        }

        _binToStr(bin) {
            let str = "";
            // অপ্টিমাইজেশন: পুরোটা কনভার্ট না করে আগে হেডার চেক করা উচিত
            // কিন্তু সিম্পলিসিটির জন্য আমরা পুরোটা ট্রাই করি
            try {
                for (let i = 0; i < bin.length; i += 8) {
                    const byte = bin.substr(i, 8);
                    if (byte.length < 8) break;
                    str += String.fromCharCode(parseInt(byte, 2));
                }
            } catch (e) { return null; }
            return str;
        }

        _isZone(x, y, s) {
            return this.config.zones.some(z => 
                x < z.x + z.w + s && x + s > z.x - s && 
                y < z.y + z.h + s && y + s > z.y - s
            );
        }

        _drawMarkers(ctx) {
            this.config.zones.forEach(z => {
                ctx.clearRect(z.x, z.y, z.w, z.h);
                ctx.fillStyle = "#fff"; ctx.fillRect(z.x, z.y, z.w, z.h);
                ctx.strokeStyle = "#000"; ctx.lineWidth = 4; ctx.strokeRect(z.x, z.y, z.w, z.h);
                ctx.fillStyle = "#000"; ctx.font = "bold 50px Arial"; ctx.textAlign = "center";
                ctx.fillText(z.l, z.x + z.w/2, z.y + z.h/2 + 18);
            });
        }
    }

    // গ্লোবাল ইন্সট্যান্স তৈরি
    global.FZX = new FZXEngine();

})(window);
