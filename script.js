Chart.register(ChartDataLabels);
let allLogs = [];
let charts = {};

// Helper: Convert URL image to Base64 for PDF
async function getBase64FromUrl(url) {
    const data = await fetch(url);
    const blob = await data.blob();
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(blob); 
        reader.onloadend = () => resolve(reader.result);
    });
}

// Event: File Input
document.getElementById("jsonFiles").addEventListener("change", function() {
    const files = this.files;
    allLogs = [];
    let count = 0;
    
    for (let file of files) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                let data = JSON.parse(e.target.result);
                allLogs = allLogs.concat(Array.isArray(data) ? data : (data.result || []));
                count++;
                if(count === files.length) processData();
            } catch (err) {
                console.error("Error parsing JSON:", err);
            }
        };
        reader.readAsText(file);
    }
});

function processData() {
    let counts = { rule: {}, country: {}, ip: {}, host: {}, path: {}, asn: {} };
    
    allLogs.forEach(log => {
        counts.rule[log.description] = (counts.rule[log.description] || 0) + 1;
        counts.country[log.clientCountryName] = (counts.country[log.clientCountryName] || 0) + 1;
        counts.ip[log.clientIP] = (counts.ip[log.clientIP] || 0) + 1;
        counts.host[log.clientRequestHTTPHost] = (counts.host[log.clientRequestHTTPHost] || 0) + 1;
        counts.path[log.clientRequestPath] = (counts.path[log.clientRequestPath] || 0) + 1;
        counts.asn[log.clientASNDescription] = (counts.asn[log.clientASNDescription] || 0) + 1;
    });

    // Update Stats
    document.getElementById("totalAttack").innerText = allLogs.length.toLocaleString();
    document.getElementById("totalIP").innerText = Object.keys(counts.ip).length;
    document.getElementById("totalCountry").innerText = Object.keys(counts.country).length;
    document.getElementById("topRule").innerText = Object.keys(counts.rule).sort((a,b)=>counts.rule[b]-counts.rule[a])[0] || "-";

    // Draw Charts
    drawChart("ruleChart", top5(counts.rule));
    drawChart("countryChart", top5(counts.country));
    drawChart("ipChart", top5(counts.ip));
    drawChart("hostChart", top5(counts.host));
    drawChart("pathChart", top5(counts.path));
    drawChart("asnChart", top5(counts.asn));

    // Update Table Preview
    const tbody = document.getElementById("logTable");
    tbody.innerHTML = allLogs.slice(0, 100).map(log => `
        <tr>
            <td>${log.datetime}</td>
            <td>${log.clientIP}</td>
            <td>${log.clientCountryName}</td>
            <td>${log.clientRequestHTTPHost}</td>
            <td>${log.description}</td>
        </tr>
    `).join('');
}

function top5(obj) {
    return Object.fromEntries(Object.entries(obj).sort((a,b)=>b[1]-a[1]).slice(0, 5));
}

function drawChart(id, data) {
    if(charts[id]) charts[id].destroy();
    
    const ctx = document.getElementById(id).getContext('2d');
    const colorSchemes = {
        ruleChart: ['#f87171', '#ef4444'],
        countryChart: ['#60a5fa', '#3b82f6'],
        ipChart: ['#fbbf24', '#f59e0b'],
        hostChart: ['#34d399', '#10b981'],
        pathChart: ['#a78bfa', '#8b5cf6'],
        asnChart: ['#f472b6', '#ec4899']
    };

    const colors = colorSchemes[id] || ['#94a3b8', '#64748b'];
    const gradient = ctx.createLinearGradient(0, 0, 400, 0);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(1, colors[1]);

    charts[id] = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: Object.keys(data),
            datasets: [{ 
                data: Object.values(data), 
                backgroundColor: gradient,
                borderRadius: 10,
                barThickness: 15
            }]
        },
        options: { 
            indexAxis: 'y', 
            maintainAspectRatio: false,
            plugins: { 
                legend: { display: false },
                datalabels: {
                    color: colors[1],
                    anchor: 'end',
                    align: 'right',
                    offset: 12,
                    font: { weight: 'bold', size: 12 },
                    formatter: (value) => value.toLocaleString()
                } 
            },
            scales: {
                x: { display: false },
                y: {
                    grid: { display: false },
                    border: { display: false },
                    ticks: { color: '#475569', font: { size: 11, weight: 'bold' } }
                }
            }
        }
    });
}

async function generatePDF() {
    if (allLogs.length === 0) {
        alert("Silakan masukkan file JSON terlebih dahulu.");
        return;
    }

    const { jsPDF } = window.jspdf;
    let doc = new jsPDF("p", "mm", "a4");
    const pageWidth = doc.internal.pageSize.getWidth();
    const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

    // --- 1. COVER PAGE ---
    try {
        const logo = await getBase64FromUrl(document.getElementById("logoImg").src);
        doc.addImage(logo, "PNG", (pageWidth/2)-15, 40, 30, 40);
    } catch(e) { console.error("Logo failed to load"); }
    
    doc.setFont("helvetica", "bold").setFontSize(22);
    doc.text("LAPORAN MINGGUAN", pageWidth/2, 90, {align: "center"});
    doc.setFontSize(18).text("SECURITY OPERATION CENTER (SOC)", pageWidth/2, 100, {align: "center"});
    doc.setFontSize(14).setFont("helvetica", "normal").text("Kabupaten Tulang Bawang", pageWidth/2, 110, {align: "center"});
    doc.setLineWidth(0.5).line(40, 120, pageWidth-40, 120);
    doc.setFontSize(11).text(`Tim: IT Security Engineer`, pageWidth/2, 135, {align: "center"});
    doc.text(`Periode: ${today}`, pageWidth/2, 142, {align: "center"});
    doc.text("Disusun oleh: Bidang Persandian", pageWidth/2, 149, {align: "center"});

    // --- 2. EXECUTIVE SUMMARY ---
    doc.addPage();
    let currentY = 25; 
    const margin = 20;
    const contentWidth = 170; 

    doc.setFont("helvetica", "bold").setFontSize(16).text("Executive Summary", margin, currentY);
    currentY += 10;
    doc.setFont("helvetica", "normal").setFontSize(11);

    const totalAttacks = allLogs.length;
    const totalIPs = document.getElementById("totalIP").innerText;
    const totalCountries = document.getElementById("totalCountry").innerText;
    const topAttackType = document.getElementById("topRule").innerText;

    let execText = `Selama periode monitoring, sistem Security Operation Center (SOC) mendeteksi total ${totalAttacks} percobaan serangan terhadap infrastruktur Kabupaten Tulang Bawang. Aktivitas ini berasal dari ${totalCountries} negara yang melibatkan ${totalIPs} alamat IP unik. Berdasarkan analisis log, metode serangan yang paling sering muncul adalah "${topAttackType}".`;
    let splitExec = doc.splitTextToSize(execText, contentWidth);
    doc.text(splitExec, margin, currentY, { align: "justify" });
    currentY += (splitExec.length * 6) + 15;

    doc.setFont("helvetica", "bold").setFontSize(16).text("Threat Analysis", margin, currentY);
    currentY += 10;
    doc.setFont("helvetica", "normal").setFontSize(11);

    const uniqueDescriptions = [...new Set(allLogs.map(log => log.description))].slice(0, 5);
    const targetPaths = [...new Set(allLogs.map(log => log.clientRequestPath))].slice(0, 3);

    doc.text("Kategori ancaman utama yang terdeteksi:", margin, currentY);
    currentY += 8;
    uniqueDescriptions.forEach(item => {
        doc.text(`• ${item}`, margin + 5, currentY); 
        currentY += 6;
    });

    // --- 3. CHARTS PAGES ---
    const chartData = [
        {id: "ruleChart", title: "Grafik Serangan Berdasarkan Rule", desc: "Menunjukkan jenis payload serangan yang terdeteksi WAF."},
        {id: "countryChart", title: "Grafik Serangan Berdasarkan Negara", desc: "Menunjukkan distribusi geografis asal serangan."},
        {id: "ipChart", title: "Grafik Top Attacker IP", desc: "Daftar IP paling agresif yang direkomendasikan untuk diblokir."},
        {id: "hostChart", title: "Grafik Target Domain", desc: "Subdomain yang paling sering menjadi target eksploitasi."},
        {id: "pathChart", title: "Visualisasi: Path", desc: "Endpoint sensitif yang sering dipindai oleh aktor ancaman."},
        {id: "asnChart", title: "Visualisasi: ASN", desc: "Penyedia jaringan yang digunakan oleh penyerang."}
    ];

    for (let item of chartData) {
        doc.addPage();
        doc.setFont("helvetica", "bold").setFontSize(14).text(item.title, 20, 20);
        let canvas = document.getElementById(item.id);
        doc.addImage(canvas.toDataURL("image/png"), 'PNG', 20, 30, 170, 80);
        doc.setFont("helvetica", "italic").setFontSize(10).text(item.desc, 20, 120, {maxWidth: 170});
    }

    // --- 4. FULL LOGS ---
    doc.addPage();
    doc.setFont("helvetica", "bold").setFontSize(14).text("Attack Logs (Seluruh Data)", 20, 20);
    let y = 30;
    doc.setFontSize(7).setFont("courier", "normal");
    
    allLogs.forEach((log) => {
        if(y > 285) { doc.addPage(); y = 20; }
        let text = `${log.datetime} | ${log.clientIP} | ${log.clientCountryName} | ${log.description.substring(0,60)}`;
        doc.text(text, 20, y);
        y += 5;
    });

    doc.save(`Report_SOC_${Date.now()}.pdf`);
}

document.getElementById("generateBtn").addEventListener("click", generatePDF);