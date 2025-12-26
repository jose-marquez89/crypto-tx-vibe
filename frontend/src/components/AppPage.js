import React, { useState, useEffect } from 'react';
import {
  Container, Typography, Box, Button, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, CircularProgress,
  Accordion, AccordionSummary, AccordionDetails, Grid, FormControl, InputLabel, Select, MenuItem
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import * as duckdb from '@duckdb/duckdb-wasm';
import { Line, Bar } from 'react-chartjs-2';
import { Chart, registerables } from 'chart.js';
import 'chartjs-adapter-date-fns';
Chart.register(...registerables);


const AppPage = () => {
  const [file, setFile] = useState(null);
  const [db, setDb] = useState(null);
  const [dbStatus, setDbStatus] = useState('initializing');
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [detailedError, setDetailedError] = useState(null);
  const [assetList, setAssetList] = useState([]);
  const [selectedAsset, setSelectedAsset] = useState('');

  useEffect(() => {
    const initDb = async () => {
      try {
        setDbStatus('initializing');
        const workerUrl = new URL('duckdb-browser-eh.worker.js', window.location.origin);
        const wasmUrl = new URL('duckdb-eh.wasm', window.location.origin);
        const worker = new Worker(workerUrl.toString());
        const logger = new duckdb.ConsoleLogger();
        const db = new duckdb.AsyncDuckDB(logger, worker);
        await db.instantiate(wasmUrl.toString());
        setDb(db);
        setDbStatus('ready');
      } catch (e) {
        console.error("DB Instantiation Error:", e);
        setError("Error initializing the database. Please try refreshing the page.");
        setDetailedError(e);
        setDbStatus('error');
      }
    };
    initDb();
  }, []);

  const handleFileChange = (event) => {
    setFile(event.target.files[0]);
    setResults(null);
    setError(null);
    setDetailedError(null);
    setAssetList([]);
    setSelectedAsset('');
  };

  const processTransactions = (transactions) => {
    const gainsByAsset = {};
    const balanceOverTime = {};
    const monthlyGains = {};
  
    const txByAsset = transactions.reduce((acc, tx) => {
      if (!acc[tx.Asset]) {
        acc[tx.Asset] = { buys: [], sells: [] };
      }
      const txWithFee = { ...tx, Fee: tx.Fee || 0, Date: new Date(tx.Date) };
      if (tx.Type === 'BUY') acc[tx.Asset].buys.push(txWithFee);
      else if (tx.Type === 'SELL') acc[tx.Asset].sells.push(txWithFee);
      return acc;
    }, {});
  
    const allAssets = Object.keys(txByAsset).sort();
    setAssetList(allAssets);
    setSelectedAsset(allAssets[0] || '');
  
    for (const asset of allAssets) {
      let buys = txByAsset[asset].buys.sort((a, b) => a.Date - b.Date);
      const sells = txByAsset[asset].sells.sort((a, b) => a.Date - b.Date);
      let totalGain = 0;
  
      // Calculate balance over time for this asset
      balanceOverTime[asset] = [];
      let currentBalance = 0;
      const allTxsSorted = [...buys, ...sells].sort((a, b) => a.Date - b.Date);
      for (const tx of allTxsSorted) {
        currentBalance += tx.Type === 'BUY' ? tx.Quantity : -tx.Quantity;
        balanceOverTime[asset].push({ x: tx.Date, y: currentBalance });
      }
  
      // Calculate gains for this asset
      for (const sell of sells) {
        let sellQuantity = sell.Quantity;
        let costBasis = 0;
  
        for (let i = 0; i < buys.length && sellQuantity > 0; i++) {
          const buy = buys[i];
          if (buy.Date > sell.Date) continue;
  
          const quantityToProcess = Math.min(sellQuantity, buy.Quantity);
          if (quantityToProcess <= 0) continue;
  
          costBasis += quantityToProcess * buy.Price + (buy.Fee ? (quantityToProcess / buy.Quantity) * buy.Fee : 0);
          buy.Quantity -= quantityToProcess;
          sellQuantity -= quantityToProcess;
        }
        
        const proceeds = (sell.Quantity * sell.Price) - sell.Fee;
        const gain = proceeds - costBasis;
        totalGain += gain;
  
        const month = sell.Date.toISOString().slice(0, 7); // YYYY-MM
        monthlyGains[month] = (monthlyGains[month] || 0) + gain;
  
        buys = buys.filter(b => b.Quantity > 0);
      }
      gainsByAsset[asset] = totalGain;
    }
  
    return {
      gainsByAsset: Object.entries(gainsByAsset).map(([Asset, total_gain]) => ({ Asset, total_gain })),
      balanceOverTime,
      monthlyGains: Object.entries(monthlyGains).sort(([a], [b]) => a.localeCompare(b)).map(([label, data]) => ({ label, data }))
    };
  };

  const readFileAsText = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });

  const handleFileUpload = async () => {
    if (!file || !db) return;
    setIsProcessing(true);
    setError(null);
    setDetailedError(null);
    let conn;
    try {
      const csvData = await readFileAsText(file);
      await db.registerFileText('transactions.csv', csvData);
      conn = await db.connect();
      const query = `SELECT "Date"::VARCHAR as "Date", "Type", "Asset", "Quantity", "Price", "Fee" FROM 'transactions.csv'`;
      const result = await conn.query(query);
      const transactions = result.toArray().map(row => row.toJSON());
      const processedResults = processTransactions(transactions);
      setResults(processedResults);
    } catch (e) {
      console.error("Processing Error:", e);
      setError('Could not process CSV. Please check the file format and column names.');
      setDetailedError(e);
      setResults(null);
    } finally {
      if (conn) await conn.close();
      if (db) await db.dropFile('transactions.csv');
      setIsProcessing(false);
    }
  };

  return (
    <Container maxWidth="lg">
      <Box sx={{ my: 4 }}>
        <Typography variant="h2" component="h1" gutterBottom>Crypto Tax Tracker</Typography>
        <Typography variant="h5" component="h2" gutterBottom>Your simple solution for tracking crypto gains and losses.</Typography>
        
        <Paper sx={{ p: 2, my: 2 }}>
          <Typography variant="h6">Upload Your CSV</Typography>
          <input type="file" accept=".csv" onChange={handleFileChange} style={{ display: 'block', margin: '10px 0' }} />
          <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
            <Button variant="contained" onClick={handleFileUpload} disabled={!file || dbStatus !== 'ready' || isProcessing}>
              {isProcessing ? <CircularProgress size={24} /> : 'Process Transactions'}
            </Button>
            {dbStatus === 'initializing' && <Box sx={{ display: 'flex', alignItems: 'center', ml: 2 }}><CircularProgress size={24} sx={{ mr: 1 }} /><Typography variant="body2">Initializing database...</Typography></Box>}
            {dbStatus === 'error' && <Typography variant="body2" color="error" sx={{ ml: 2 }}>Database failed to load. Please refresh.</Typography>}
          </Box>
        </Paper>

        {error && (
          <Paper sx={{ p: 2, mt: 2, backgroundColor: 'error.dark' }}>
            <Typography color="white">{error}</Typography>
            {detailedError && (
              <Accordion sx={{ mt: 2, bgcolor: '#333', color: 'white' }}><AccordionSummary expandIcon={<ExpandMoreIcon sx={{ color: 'white' }} />}><Typography variant="body2">See details</Typography></AccordionSummary><AccordionDetails><Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace', wordBreak: 'break-all' }}>{detailedError.toString()}</Box></AccordionDetails></Accordion>
            )}
          </Paper>
        )}

        {results && (
          <Grid container spacing={3} sx={{ mt: 2 }}>
            <Grid item xs={12} md={6}>
              <Typography variant="h6">Capital Gains by Asset</Typography>
              <TableContainer component={Paper}>
                <Table>
                  <TableHead><TableRow><TableCell>Asset</TableCell><TableCell align="right">Total Gain/Loss</TableCell></TableRow></TableHead>
                  <TableBody>
                    {results.gainsByAsset.map((row) => (
                      <TableRow key={row.Asset}>
                        <TableCell component="th" scope="row" sx={{ display: 'flex', alignItems: 'center' }}>
                          <img 
                            src={`https://static.coincap.io/assets/icons/${row.Asset.toLowerCase()}@2x.png`}
                            alt={`${row.Asset} icon`}
                            width="24" 
                            height="24" 
                            style={{ marginRight: '10px', borderRadius: '50%' }}
                            onError={(e) => {
                              e.currentTarget.onerror = null; // prevent infinite loop
                              e.currentTarget.src = "/icons/generic-coin.svg";
                            }}
                          />
                          {row.Asset}
                        </TableCell>
                        <TableCell align="right">{typeof row.total_gain === 'number' ? row.total_gain.toFixed(2) : row.total_gain}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="h6">Monthly Performance</Typography>
              <Paper sx={{ p: 2 }}>
                <Bar data={{
                  labels: results.monthlyGains.map(item => item.label),
                  datasets: [{
                    label: 'Total Gain/Loss',
                    data: results.monthlyGains.map(item => item.data),
                    backgroundColor: results.monthlyGains.map(item => item.data >= 0 ? 'rgba(75, 192, 192, 0.6)' : 'rgba(255, 99, 132, 0.6)'),
                  }]
                }} options={{ responsive: true, plugins: { legend: { display: false } } }} />
              </Paper>
            </Grid>
            <Grid item xs={12}>
              <Typography variant="h6">Asset Balance Over Time</Typography>
              <Paper sx={{ p: 2 }}>
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Asset</InputLabel>
                  <Select value={selectedAsset} label="Asset" onChange={(e) => setSelectedAsset(e.target.value)}>
                    {assetList.map(asset => <MenuItem key={asset} value={asset}>{asset}</MenuItem>)}
                  </Select>
                </FormControl>
                {selectedAsset && results.balanceOverTime[selectedAsset] && (
                  <Line data={{
                    datasets: [{
                      label: `${selectedAsset} Balance`,
                      data: results.balanceOverTime[selectedAsset],
                      borderColor: 'rgb(75, 192, 192)',
                      tension: 0.1
                    }]
                  }} options={{
                    responsive: true,
                    scales: { x: { type: 'time', time: { unit: 'day' } } }
                  }} />
                )}
              </Paper>
            </Grid>
          </Grid>
        )}
      </Box>
    </Container>
  );
};

export default AppPage;
