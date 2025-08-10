// JSONPowerDB Configuration
const baseURL = "http://api.login2explore.com:5577";
const connToken = "90934942|-31949248735507342|90959439"; // Renamed for clarity
const dbName = "EMPLOYEE-DB";
const relationName = "EMPLOYEE-TABLE";

// Local database fallback
let localDB = [
  { rec_no: 1, json: { id: 101, name: "John Doe", salary: 50000, hra: 8000, da: 5000, deduction: 2000 }}
];

// Global variables
let usingLocalDB = false;

// DOM elements
const empId = document.getElementById("empId");
const empName = document.getElementById("empName");
const salary = document.getElementById("salary");
const hra = document.getElementById("hra");
const da = document.getElementById("da");
const deduction = document.getElementById("deduction");
const saveBtn = document.getElementById("saveBtn");
const changeBtn = document.getElementById("changeBtn");
const resetBtn = document.getElementById("resetBtn");
const dbStatus = document.getElementById("dbStatus");
const statusText = document.getElementById("statusText");

// Update status indicator
function updateStatus(message, isConnected) {
  statusText.textContent = message;
  dbStatus.className = `status-indicator ${isConnected ? 'status-connected' : 'status-local'}`;
}

// Execute JPQL commands
async function executeJpdbCommand(command, endpoint) {
  const url = `${baseURL}${endpoint}`;
  
  if (usingLocalDB) {
    console.log("Using Local DB for:", command);
    updateStatus('Using local database (JSONPowerDB unavailable)', false);
    return { status: 400, message: "Local DB mode is active." };
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 
        'Content-Type': 'text/plain' // <-- THE ONLY CHANGE IS HERE
      },
      body: JSON.stringify(command)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }
    
    const result = await response.json();
    console.log('JPDB Response:', result);

    if (dbStatus.classList.contains('status-local')) {
        updateStatus('Connected to JSONPowerDB', true);
    }
    
    return result;

  } catch (error) {
    console.error('JPDB Request Failed:', error);
    usingLocalDB = true;
    updateStatus('Using local database (JSONPowerDB unavailable)', false);
    return { status: 500, message: "Failed to connect to JSONPowerDB." };
  }
}

// Get employee by ID
async function getEmployeeById(id) {
  const getCommand = {
    token: connToken,
    cmd: "GET_BY_KEY",
    dbName: dbName,
    rel: relationName,
    jsonStr: { id: id }
  };
  const result = await executeJpdbCommand(getCommand, "/api/irl"); // Use IRL for GET
  
  if (result.status === 200 && result.data) {
    // JPDB wraps the data in a `json` object and adds a `rec_no`
    return JSON.parse(result.data).json;
  }
  return null;
}

// Save new employee
async function saveEmployee(employeeData) {
  const saveCommand = {
    token: connToken,
    cmd: "PUT",
    dbName: dbName,
    rel: relationName,
    jsonStr: employeeData
  };
  const result = await executeJpdbCommand(saveCommand, "/api/iml"); // Use IML for PUT/UPDATE
  return result && result.status === 200;
}

// Update existing employee
async function updateEmployee(recordNumber, employeeData) {
    const updateCommand = {
        token: connToken,
        cmd: "UPDATE",
        dbName: dbName,
        rel: relationName,
        jsonStr: {
            [recordNumber]: employeeData
        }
    };
    const result = await executeJpdbCommand(updateCommand, "/api/iml");
    return result && result.status === 200;
}


// Utility functions
function setFormState(enabled, isNewRecord = false) {
  empName.disabled = !enabled;
  salary.disabled = !enabled;
  hra.disabled = !enabled;
  da.disabled = !enabled;
  deduction.disabled = !enabled;
  
  saveBtn.disabled = !isNewRecord;
  changeBtn.disabled = isNewRecord || !enabled;
  resetBtn.disabled = false;
}

function clearForm() {
  empId.value = "";
  empName.value = "";
  salary.value = "";
  hra.value = "";
  da.value = "";
  deduction.value = "";
  
  setFormState(false);
  
  saveBtn.disabled = true;
  changeBtn.disabled = true;
  resetBtn.disabled = true;
  empId.disabled = false;
  empId.focus();
  
  // Clear the record number from the element's data
  empId.dataset.rec_no = "";
}

function validateForm() {
  if (!empId.value || !empName.value || !salary.value || !hra.value || !da.value || !deduction.value) {
    alert("All fields are required!");
    return false;
  }
  return true;
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
  console.log('Page loaded');
  clearForm();
  // We'll test the connection on the first action instead of on load.
  updateStatus('Ready. Enter an Employee ID.', 'status-local'); 
});

empId.addEventListener("blur", async () => {
  const idVal = parseInt(empId.value);
  if (!idVal) return;

  const getReq = {
    token: connToken,
    dbName: dbName,
    rel: relationName,
    cmd: "FIND_RECORD",
    jsonStr: {
        id: idVal,
    }
  };
  const result = await executeJpdbCommand(getReq, "/api/irl");
  
  if (result.status === 200 && result.data.length > 0) {
    // Record found - fill form
    const record = result.data[0];
    const existingData = record.json;
    
    empName.value = existingData.name;
    salary.value = existingData.salary;
    hra.value = existingData.hra;
    da.value = existingData.da;
    deduction.value = existingData.deduction;
    
    // Store the unique record number for updates
    empId.dataset.rec_no = record.rec_no; 
    
    setFormState(true, false); // Enable form, not for new record
    empId.disabled = true;
    empName.focus();

  } else {
    // Record not found - enable for new entry
    setFormState(true, true); // Enable form for a new record
    empName.focus();
    resetBtn.disabled = false;
  }
});

saveBtn.addEventListener("click", async () => {
  if (!validateForm()) return;
  
  const employeeData = {
    id: parseInt(empId.value),
    name: empName.value,
    salary: parseFloat(salary.value),
    hra: parseFloat(hra.value),
    da: parseFloat(da.value),
    deduction: parseFloat(deduction.value)
  };

  const success = await saveEmployee(employeeData);
  
  if (success) {
    alert("Record saved successfully!");
    clearForm();
  } else {
    alert("Failed to save record. Check console for details.");
  }
});

changeBtn.addEventListener("click", async () => {
  if (!validateForm()) return;
  
  const recordNumber = empId.dataset.rec_no;
  if (!recordNumber) {
    alert("Error: Cannot update record without a record number. Please re-enter ID.");
    return;
  }

  const employeeData = {
    id: parseInt(empId.value),
    name: empName.value,
    salary: parseFloat(salary.value),
    hra: parseFloat(hra.value),
    da: parseFloat(da.value),
    deduction: parseFloat(deduction.value)
  };

  const success = await updateEmployee(recordNumber, employeeData);
  
  if (success) {
    alert("Record updated successfully!");
    clearForm();
  } else {
    alert("Failed to update record. Check console for details.");
  }
});

resetBtn.addEventListener("click", () => {
  clearForm();
});